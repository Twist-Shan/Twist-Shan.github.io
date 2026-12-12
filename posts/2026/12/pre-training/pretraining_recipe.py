"""Teaching examples for LLM pre-training. Run with Python 3.9+.

The final sensitivity check starts from the last fitted minimum in Llama 3,
Figure 2 (https://arxiv.org/pdf/2407.21783v3#page=8). Other examples use
illustrative inputs. No corpus or model is needed.
"""

from math import isclose
from typing import NamedTuple


def plan_mixture(pools, stages):
    """Plan token counts and average passes over fixed, disjoint source pools.

    pools maps source names to available token counts. Each stage is a pair
    (token budget, token shares). All counts use the same tokenizer and units.
    Fractional counts are expectations. A sampler can realize different counts.
    """
    if not pools or any(type(n) is not int or n <= 0 for n in pools.values()):
        raise ValueError("Each pool needs a positive integer token count.")

    by_stage = []
    for budget, shares in stages:
        if type(budget) is not int or budget <= 0:
            raise ValueError("Each stage needs a positive integer token budget.")
        if shares.keys() != pools.keys():
            raise ValueError("Give every source a share, including zero shares.")
        if any(not 0 <= p <= 1 for p in shares.values()):
            raise ValueError("Use fractions between 0 and 1.")
        if not isclose(sum(shares.values()), 1.0, rel_tol=0, abs_tol=1e-12):
            raise ValueError("Token shares must sum to one in each stage.")
        by_stage.append({name: budget * shares[name] for name in pools})

    if not by_stage:
        raise ValueError("Supply at least one training stage.")
    total = {name: sum(stage[name] for stage in by_stage) for name in pools}
    passes = {name: total[name] / pools[name] for name in pools}
    return by_stage, total, passes


class Row(NamedTuple):
    position: int
    token: str
    target: str
    visible: tuple[int, ...]
    score: bool


def packed_rows(docs, *, isolate=True, mask_boundary=True):
    """Trace causal attention and next-token targets in one unpadded block.

    Supply nonempty lists of token strings without special tokens. Each EOS
    belongs to the document it closes. There is no beginning-of-document token.
    Listing every visible index is practical only for tiny examples.
    """
    tokens, starts = [], []
    for doc in docs:
        if not doc or isinstance(doc, str) or "<eos>" in doc:
            raise ValueError("Supply a nonempty token list without <eos>.")
        start = len(tokens)
        tokens.extend(doc)
        tokens.append("<eos>")
        starts.extend([start] * (len(doc) + 1))
    if not tokens:
        raise ValueError("Supply at least one document.")

    rows = []
    # The last token has no next token within this block.
    for i in range(len(tokens) - 1):
        left = starts[i] if isolate else 0
        visible = tuple(range(left, i + 1))
        crosses_boundary = starts[i] != starts[i + 1]
        score = not (mask_boundary and crosses_boundary)
        rows.append(Row(i, tokens[i], tokens[i + 1], visible, score))
    return rows


def main():
    million = 1_000_000
    pools = {"web": 1_000 * million, "math": 20 * million}
    stages = [
        (800 * million, {"web": 0.95, "math": 0.05}),
        (200 * million, {"web": 0.80, "math": 0.20}),
    ]
    amounts, total, passes = plan_mixture(pools, stages)
    print("Illustrative token plan")
    print(f"{'source':<7}{'Pre-training':>14}{'Mid-training':>15}{'total':>15}{'passes':>10}")
    for name in pools:
        print(f"{name:<7}{amounts[0][name]:14,.0f}{amounts[1][name]:15,.0f}"
              f"{total[name]:15,.0f}{passes[name]:9.2f}x")

    # A constant 8% math share has the same totals but a different timeline.
    flat = [(budget, {"web": 0.92, "math": 0.08}) for budget, _ in stages]
    flat_amounts, flat_total, _ = plan_mixture(pools, flat)
    assert flat_amounts != amounts and flat_total == total
    assert passes == {"web": 0.92, "math": 4.0}

    docs = [["Snow", "melts"], ["Birds", "fly"]]
    for isolate in (False, True):
        for mask in (False, True):
            rows = packed_rows(docs, isolate=isolate, mask_boundary=mask)
            print(f"\nisolate={isolate}  mask_boundary={mask}")
            print(" i  input   target  score  visible positions")
            for row in rows:
                print(f"{row.position:2}  {row.token:<8}{row.target:<8}"
                      f"{int(row.score):5}  {row.visible}")
            assert rows[1].target == "<eos>" and rows[1].score
            assert rows[2].target == "Birds" and rows[2].score == (not mask)
            assert rows[3].visible == ((3,) if isolate else (0, 1, 2, 3))
            assert sum(row.score for row in rows) == (4 if mask else 5)

    assert packed_rows([["Hi"]]) == [Row(0, "Hi", "<eos>", (0,), True)]

    # Section 9. Budget matched dense runs, with a different pool from Section 5.
    billion = 10**9
    flops = 480 * 10**18
    pools = {"math": billion, "web": 100 * billion}
    print("\nSame compute, different exposure")
    print("parameters    tokens    tokens/parameter    math passes")
    for size in (1, 2, 4):
        parameters = size * billion
        tokens = flops // (6 * parameters)
        _, _, passes = plan_mixture(pools, [(tokens, {"math": 0.10, "web": 0.90})])
        print(f"{size:9}B{tokens/billion:9.0f}B{tokens/parameters:20.0f}{passes['math']:14.1f}x")
        assert passes["math"] == 8 / size

    # A one-point extrapolation to illustrate sensitivity to the exponent.
    # Meta's actual forecast used a fit across all ten budgets.
    print("\nToken budget projected from the last Llama 3 sweep")
    for exponent in (0.50, 0.55):
        projection = 238.237963609 * billion * (3.8e25 / 1e22) ** exponent
        print(f"Exponent {exponent:.2f} -> {projection/1e12:.1f}T tokens")


if __name__ == "__main__":
    main()
