"""
Hunting efficiency and prey caught of runs of hunt-efficiency.json, from their creature log.

  npm run sim -- experiments/hunt-efficiency.json --seed 1 --name he-s1 --log --set constants.LOG_CREATURES=true
  python3 experiments/hunt-efficiency-analyze.py [--block 50] results/he-s1 results/he-s2 ...

One line for each block of generations of each run, and at the end the mean of all the runs. Only the
hunters count (the creatures of spawn zone 1), those that died included. If the population died out,
only the last run of the folder is read.
  killed   prey killed by the whole pack in a generation
  eff      kills / attacks of the whole pack, in %, all the generations of the block together
  >=3      hunters with 3 kills or more in a generation, those the ranking measures by efficiency
  attacks  attacks of each hunter in a generation
  alive    hunters alive at the end of a generation, and min, the fewest in the block
  prey     prey alive at the end of a generation, and starved, those that ran out of mass
  birth    mass at birth of the hunters
  moving   mass each hunter spent moving in a generation
"""
import csv
import sys
from collections import Counter, defaultdict

COLUMNS = ["killed", "eff", ">=3", "attacks", "alive", "min", "prey", "starved", "birth", "moving"]
HUNTER_ZONE, PREY_ZONE = "1", "2"


def number(text):
    return float(text.replace(",", ".")) if text else 0.0


def generations(folder):
    """{generation: Counter} of the last run of the folder"""
    result = defaultdict(Counter)
    code, latest = None, 0
    with open(folder + "/log-creatures.csv", encoding="utf-8-sig") as file:
        for row in csv.DictReader(file, delimiter=";"):
            generation = int(row["generation"])
            if row["simCode"] != code or generation < latest:
                result.clear()  # the population died out and the run started again
                code = row["simCode"]
            latest = generation
            stats = result[generation]
            alive = row["deathCause"] == ""
            if row["spawnZone"] == PREY_ZONE:
                stats["prey"] += alive
                stats["starved"] += row["deathCause"] == "basalConsumption"
            elif row["spawnZone"] == HUNTER_ZONE:
                kills = number(row["animalKills"])
                stats["hunters"] += 1
                stats["kills"] += kills
                stats["attacks"] += number(row["attacks"])
                stats["eligible"] += kills >= 3
                stats["alive"] += alive
                stats["birth"] += number(row["massAtBirth"])
                stats["moving"] += number(row["massMoving"])
    return result


def summary(gens):
    total = Counter()
    for generation in gens:
        total.update(generation)
    count = len(gens)
    hunters = total["hunters"] or 1
    return [
        total["kills"] / count,
        100 * total["kills"] / total["attacks"] if total["attacks"] else 0.0,
        total["eligible"] / count,
        total["attacks"] / hunters,
        total["alive"] / count,
        min(generation["alive"] for generation in gens),
        total["prey"] / count,
        total["starved"] / count,
        total["birth"] / hunters,
        total["moving"] / hunters,
    ]


def line(name, block, values):
    print(f"{name:26}{block:>10}" + "".join(f"{value:9.1f}" for value in values))


def main():
    args = sys.argv[1:]
    size = 50
    if args and args[0] == "--block":
        size = int(args[1])
        args = args[2:]
    if not args:
        sys.exit(__doc__)
    print(f"{'run':26}{'gens':>10}" + "".join(f"{name:>9}" for name in COLUMNS))
    blocks = defaultdict(list)
    for folder in args:
        data = generations(folder)
        last = max(data)
        for start in range(1, last + 1, size):
            end = min(last, start + size - 1)
            values = summary([data[g] for g in range(start, end + 1)])
            blocks[(start, end)].append(values)
            line(folder.rstrip("/").split("/")[-1], f"{start}-{end}", values)
    for (start, end), rows in sorted(blocks.items()):
        line(f"mean of {len(rows)}", f"{start}-{end}", [sum(column) / len(rows) for column in zip(*rows)])


main()
