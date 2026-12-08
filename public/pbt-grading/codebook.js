// Codebook definitions shown in the review page (edit the text here; keep the "key" values).
// After editing, rerun build_data.py if you also want CODEBOOK.md / codebook.csv updated.
window.CODEBOOK = {
  "precedence": "DIFF > RT > META > POST > VAL",
  "categories": [
    {
      "key": "DIFF",
      "name": "Differential",
      "short": "Result matches a list version of the operation.",
      "definition": "Converts the queue to a list before the call, runs a list version of the operation on it (`List.rev`, `List.filter`, a helper like `list_truncate`), and checks that `to_list` after the call equals that list.",
      "subcodes": [
        {
          "key": "model",
          "name": "List model",
          "definition": "Compared on every input."
        },
        {
          "key": "model-cond",
          "name": "List model, guarded",
          "definition": "Only compared when some condition holds; other inputs just return true."
        }
      ]
    },
    {
      "key": "RT",
      "name": "Round trip",
      "short": "Do then undo; the whole queue is back to how it started.",
      "definition": "Does an operation and then undoes it (insert then remove, `enq x` then `delete x`, reverse twice), then checks the whole queue against the original. Ifit only checks part of the result (the removed value, the head, the length), I considered it a Postcondition with the Round-trip shape flag.",
      "subcodes": [
        {
          "key": "full",
          "name": "Insert then remove",
          "definition": "Add then undo it."
        },
        {
          "key": "reverse-order",
          "name": "Remove then put back",
          "definition": "Remove then insert the removed element again."
        },
        {
          "key": "involution",
          "name": "Reverse twice",
          "definition": "`reverse` twice gives the original."
        }
      ]
    },
    {
      "key": "META",
      "name": "Metamorphic",
      "short": "Two runs (or two points in one run) give the same queue.",
      "definition": "Compares data structures from different sequences of operations (e.g., once vs twice, A vs A-then-B, or two sequences that should agree). If it strings operations together but only checks part of the result, I coded it as a Postcondition with the Several ops flag. (similar to the Round-trip shape flag)",
      "subcodes": [
        {
          "key": "idempotence",
          "name": "Idempotence",
          "definition": "Doing it twice = doing it once."
        },
        {
          "key": "composition",
          "name": "One op makes another a no-op",
          "definition": "After `delete x`, `truncate x` changes nothing."
        },
        {
          "key": "equivalence",
          "name": "Equivalent sequences",
          "definition": "`delete_first x` = `delete_last x` when x appears once."
        },
        {
          "key": "conjugation",
          "name": "Mirrored through reverse",
          "definition": "`reverse; delete_first x; reverse` = `delete_last x`."
        }
      ]
    },
    {
      "key": "POST",
      "name": "Postcondition",
      "short": "Checks an aspect of the result.",
      "definition": "Checks an aspect of the result (e.g., length, whether x is in it, the value returned, the head or tail, etc.)",
      "subcodes": [
        {
          "key": "length",
          "name": "Length",
          "definition": "Exact (one shorter, same length) or a bound (never longer)."
        },
        {
          "key": "value",
          "name": "Returned value",
          "definition": "What `remove_head`/`remove_tail` returns."
        },
        {
          "key": "membership",
          "name": "Membership",
          "definition": "Is x in the queue afterwards (`contains x q`)."
        },
        {
          "key": "ends",
          "name": "Head or tail",
          "definition": "What is at the front or back afterwards."
        },
        {
          "key": "count",
          "name": "Count",
          "definition": "How many copies of x are left."
        },
        {
          "key": "prefix",
          "name": "Prefix",
          "definition": "The result is a prefix (or subsequence) of the original."
        },
        {
          "key": "order",
          "name": "Order",
          "definition": "The other elements stay in the same order."
        },
        {
          "key": "frame",
          "name": "Rest untouched",
          "definition": "The part that shouldn't change didn't (`remove_head` leaves the tail alone)."
        },
        {
          "key": "unchanged",
          "name": "No-op when x is absent",
          "definition": "If x isn't there, nothing changes."
        },
        {
          "key": "edge",
          "name": "Empty input",
          "definition": "Empty stays empty, or removing from empty raises."
        },
        {
          "key": "constructed",
          "name": "Exact result on a hand-built input",
          "definition": "Builds a specific queue (`from_list [1; 2]`, a singleton) and checks the exact answer."
        }
      ]
    },
    {
      "key": "VAL",
      "name": "Validity",
      "short": "Only checks `valid`.",
      "definition": "The only check is `valid q` (or `valid d`) after the operation.",
      "subcodes": [
        {
          "key": "-",
          "name": "(none)",
          "definition": "No subcodes."
        }
      ]
    }
  ],
  "also_help": "Counts any other categories the property checks. E.g. a list-model check that also asserts `not (contains x q)` is Differential, also Postcondition.",
  "preconditions": [
    {
      "key": "none",
      "name": "None",
      "definition": "Every input is checked using the same postcondition."
    },
    {
      "key": "guarded",
      "name": "Guarded",
      "definition": "Some inputs just return true: `is_empty d || ...`, `if length d <= 1 then true else ...`."
    },
    {
      "key": "case_split",
      "name": "Case split",
      "definition": "Checks something different in each case (e.g., `if contains x q then shorter else unchanged`)."
    }
  ],
  "flag_groups": [
    {
      "name": "Structure",
      "help": "",
      "flags": [
        {
          "key": "r",
          "name": "Round-trip shape, partial check",
          "only": [
            "POST",
            "VAL"
          ],
          "definition": "Do/undo (e.g. insert x, remove x) but only checks part of the result."
        },
        {
          "key": "m",
          "name": "Several ops, partial check",
          "only": [
            "POST"
          ],
          "definition": "Chains operations like a metamorphic test but only checks part of the result."
        }
      ]
    },
    {
      "name": "Extra checks",
      "help": "",
      "flags": [
        {
          "key": "v",
          "name": "Also checks `valid`",
          "not": [
            "VAL"
          ],
          "definition": "`valid` on top of the main check."
        },
        {
          "key": "x",
          "name": "Expects an exception on empty",
          "definition": "Checks that removing from an empty deque raises."
        }
      ]
    },
    {
      "name": "Input",
      "help": "",
      "flags": [
        {
          "key": "k",
          "name": "Hand-built or fixed input",
          "definition": "Uses `create ()`, `from_list [...]`, or a constant x."
        },
        {
          "key": "e",
          "name": "Inserts x first",
          "definition": "`enq x` / `insert_head x` before the operation so x is there."
        }
      ]
    }
  ]
};
