"""Layer C: co-bidding graph, Louvain groups, win rotation, perennial losers, customer lock."""
from __future__ import annotations

import itertools
import math
from collections import Counter

import networkx as nx
import pandas as pd

import config
from detectors.common import pct, protocol_ref, signal


def build_graph(bids: pd.DataFrame) -> nx.Graph:
    """Companies = nodes, edge weight = number of lots they both bid on (disqualified bidders included)."""
    b = bids[~bids["is_individual"]].drop_duplicates(["lot_id", "company_key"])
    w = Counter()
    for _, keys in b.groupby("lot_id")["company_key"]:
        for a, c in itertools.combinations(sorted(keys), 2):
            w[(a, c)] += 1
    G = nx.Graph()
    for (a, c), k in w.items():
        if k >= config.GROUP_MIN_SHARED:
            G.add_edge(a, c, weight=k)
    return G


def _entropy_rotation(wins: Counter) -> float:
    """Normalized entropy of wins among group members who won (1 = perfectly taking turns)."""
    tot = sum(wins.values())
    if tot == 0 or len(wins) < 2:
        return 0.0
    h = -sum(v / tot * math.log(v / tot) for v in wins.values())
    return h / math.log(len(wins))


def _sub(G: nx.Graph, nodes) -> nx.Graph:
    """Subgraph with a fixed node/edge order: G.subgraph(set) iterates in string-hash order, which made
    Louvain (and so groups, alerts and metrics) change from run to run."""
    H = nx.Graph()
    H.add_nodes_from(sorted(nodes))
    H.add_weighted_edges_from(sorted((min(a, c), max(a, c), d["weight"]) for a, c, d in G.subgraph(nodes).edges(data=True)))
    return H


def _split(G: nx.Graph, nodes: set, seed: int, res: float = 1.0, depth: int = 0) -> list[set]:
    """Louvain, then split communities bigger than GROUP_MAX_SIZE at a higher resolution (a market != a cartel)."""
    if len(nodes) <= config.GROUP_MAX_SIZE or depth > 6:
        return [nodes]
    parts = nx.community.louvain_communities(_sub(G, nodes), weight="weight", seed=seed, resolution=res)
    if len(parts) == 1:
        return _split(G, nodes, seed, res * 1.6, depth + 1)
    out = []
    for p in parts:
        out += _split(G, set(p), seed, res * 1.3, depth + 1)
    return out


def _cohesive(G: nx.Graph, comm: set) -> bool:
    """Members really move together: dense subgraph and repeated meetings."""
    sub = G.subgraph(comm)
    return nx.density(sub) >= config.GROUP_MIN_DENSITY and sub.number_of_edges() > 0


def find_groups(bids: pd.DataFrame, deals: pd.DataFrame, seed: int = 0):
    """Returns (groups DataFrame, members DataFrame, edges DataFrame, lot->group map)."""
    G = build_graph(bids)
    comms = []
    if G.number_of_nodes():
        for c in nx.community.louvain_communities(_sub(G, G.nodes), weight="weight", seed=seed):
            comms += _split(G, set(c), seed)
    comms = sorted([c for c in comms if len(c) >= config.GROUP_MIN_SIZE and _cohesive(G, c)],
                   key=lambda c: (-len(c), sorted(c)))

    b = bids[~bids["is_individual"]].drop_duplicates(["lot_id", "company_key"])
    by_lot = b.groupby("lot_id")
    lot_parts = by_lot["company_key"].apply(set).to_dict()
    lot_winner = b[b["is_winner"]].set_index("lot_id")["company_key"].to_dict()
    lot_customer = deals.set_index("lot_id")["customer_key"].to_dict()

    groups, members, edges, lot_group = [], [], [], {}
    for i, comm in enumerate(comms, 1):
        gid = f"g_{i}"
        glots = [lot for lot, parts in lot_parts.items() if len(parts & comm) >= 2]
        if len(glots) < 2:
            continue
        won_inside = [lot for lot in glots if lot_winner.get(lot) in comm]
        wins = Counter(lot_winner[lot] for lot in won_inside)
        part = Counter(k for lot in glots for k in lot_parts[lot] & comm)
        losers = [k for k in comm if part[k] >= config.PERENNIAL_MIN_PART and wins[k] == 0]
        cust = Counter(lot_customer.get(lot) for lot in glots if lot_customer.get(lot))
        groups.append({
            "group_id": gid, "size": len(comm), "shared_tenders": len(glots),
            "wins_inside": len(won_inside) / len(glots), "rotation": _entropy_rotation(wins),
            "n_winners": len(wins), "perennial_losers": losers,
            "top_customers": [{"key": k, "lots": v} for k, v in cust.most_common(5)],
            "lots": glots,
        })
        for k in comm:
            members.append({"group_id": gid, "company_key": k, "group_participations": part[k],
                            "group_wins": wins[k]})
        for a, c, dat in G.subgraph(comm).edges(data=True):
            edges.append({"group_id": gid, "source": a, "target": c, "shared_tenders": dat["weight"]})
        for lot in glots:
            lot_group[lot] = gid
    return (pd.DataFrame(groups), pd.DataFrame(members, columns=["group_id", "company_key", "group_participations", "group_wins"]),
            pd.DataFrame(edges, columns=["group_id", "source", "target", "shared_tenders"]), lot_group, G)


def customer_lock(deals: pd.DataFrame, members: pd.DataFrame) -> pd.DataFrame:
    """(customer, category) where one group's members won >= CUSTOMER_LOCK_SHARE of the customer's lots in that
    category over the last 24 months (min 4 lots). Per category: a cartel works one market of a big customer."""
    end = deals["deal_date"].max()
    h = deals[deals["deal_date"] >= end - pd.Timedelta(days=730)]
    m = members.set_index("company_key")["group_id"]
    h = h.assign(group_id=h["winner_key"].map(m))
    keys = ["customer_key", "category_group"]
    tot = h.groupby(keys).size().rename("customer_lots")
    g = h.dropna(subset=["group_id"]).groupby(keys + ["group_id"]).size().rename("group_lots").reset_index()
    g = g.join(tot, on=keys)
    g["share"] = g["group_lots"] / g["customer_lots"]
    return g[(g["customer_lots"] >= 4) & (g["share"] >= config.CUSTOMER_LOCK_SHARE)]


def detect(deals_win: pd.DataFrame, bids: pd.DataFrame, groups: pd.DataFrame, members: pd.DataFrame,
           lot_group: dict, locks: pd.DataFrame) -> list[dict]:
    """deals_win: deals in the alert window. Signals for lots where a group co-bid or a group won the lot."""
    out = []
    gi = groups.set_index("group_id") if len(groups) else None
    member_group = members.set_index("company_key")["group_id"].to_dict()
    lot_parts = bids.drop_duplicates(["lot_id", "company_key"]).groupby("lot_id")["company_key"].apply(set).to_dict()
    lock_idx = {(r.customer_key, r.category_group, r.group_id): r for r in locks.itertuples(index=False)}

    for r in deals_win.itertuples(index=False):
        lot = r.lot_id
        gid = lot_group.get(lot)
        if gid is not None and gi is not None:
            g = gi.loc[gid]
            refs = [protocol_ref(lot), {"type": "group", "id": gid, "label": f"Группа {gid}"}]
            if g["shared_tenders"] >= 3 and g["n_winners"] >= 2 and g["rotation"] >= 0.6 and g["wins_inside"] >= 0.5:
                out.append(signal(lot, "graph", "rotation_in_group", g["rotation"] * min(1.0, g["wins_inside"] + 0.2),
                                  f"Компании группы {gid} ({g['size']} фирм) встречались в {g['shared_tenders']} лотах "
                                  f"и выигрывают по очереди: {g['n_winners']} разных победителя, ротация {pct(g['rotation'], 0)}",
                                  {"group_size": g["size"], "shared_tenders": g["shared_tenders"],
                                   "rotation": g["rotation"], "wins_inside": g["wins_inside"]}, refs))
            if g["shared_tenders"] >= 3 and g["wins_inside"] >= 0.7:
                out.append(signal(lot, "graph", "group_wins_inside", g["wins_inside"],
                                  f"В {pct(g['wins_inside'], 0)} совместных лотов группы {gid} победа остаётся внутри группы",
                                  {"wins_inside": g["wins_inside"], "shared_tenders": g["shared_tenders"]}, refs))
            losers = set(g["perennial_losers"]) & lot_parts.get(lot, set())
            if losers:
                out.append(signal(lot, "graph", "perennial_loser", min(1.0, 0.6 + 0.2 * len(losers)),
                                  (f"В лоте участвует «вечный проигравший» группы {gid}: подаёт заявки вместе с группой, "
                                   f"но ни разу не выигрывал у своих" if len(losers) == 1 else
                                   f"В лоте участвуют {len(losers)} «вечных проигравших» группы {gid}: подают заявки "
                                   f"вместе с группой, но ни разу не выигрывали у своих"),
                                  {"perennial_losers": len(losers), "group_size": g["size"]}, refs))
        # customer_lock: the winner's group holds this customer
        wg = member_group.get(r.winner_key)
        if wg is not None and (r.customer_key, r.category_group, wg) in lock_idx:
            lk = lock_idx[(r.customer_key, r.category_group, wg)]
            out.append(signal(lot, "graph", "customer_lock", min(1.0, lk.share),
                              f"Компании группы {wg} выиграли {lk.group_lots} из {lk.customer_lots} лотов этого "
                              f"заказчика в категории за 2 года ({pct(lk.share, 0)})",
                              {"group_lots": lk.group_lots, "customer_lots": lk.customer_lots, "share": lk.share},
                              [{"type": "lot", "id": str(lot), "label": f"Лот {lot}"},
                               {"type": "group", "id": wg, "label": f"Группа {wg}"}]))
    return out
