# Codebook

One unit = one property (the function passed to one `run_property_test`). Each one comes with how it was coded:

1. a main category,
2. a subcode,
3. any other categories it also checks,
4. any flags,
5. for Postcondition only, how it handles preconditions (with the input flags),
6. notes, if any.

Judge the coding against what the code actually checks. Ignore the test name. Wrong properties still get a category.

The examples here aren't in the 66 you'll review.

## 1. Main category

If the property-based test contains more than one kind of property, the main category is the highest in this order: Differential > Round trip > Metamorphic > Postcondition > Validity. Any other properties are reported under Also contains.

| Category | |
|---|---|
| **Differential** | Result matches a list version of the operation. |
| **Round trip** | Do then undo; the whole queue is back to how it started. |
| **Metamorphic** | Two runs (or two points in one run) give the same queue. |
| **Postcondition** | Checks an aspect of the result. |
| **Validity** | Only checks `valid`. |

Rough order to ask in:

1. Is `to_list` after the call compared with a list version of the operation? **Differential**.
2. Do then undo, and the whole queue compared with the start? **Round trip**. Do/undo but only checks part of it? Postcondition (or Validity) + the Round-trip shape flag.
3. Whole queues compared across two sequences (twice vs once, etc.)? **Metamorphic**. Chained ops but only part checked? Postcondition + the Several ops flag.
4. One thing about the result (length, membership, value, head/tail...)? **Postcondition**.
5. Only `valid`? **Validity**.

### Differential

Converts the queue to a list before the call, runs a list version of the operation on it (`List.rev`, `List.filter`, a helper like `list_truncate`), and checks that `to_list` after the call equals that list.

| Subcode | Meaning | Example |
|---|---|---|
| List model | Compared on every input. | P023 (`truncate`): “truncate returns the correct truncate result” |
| List model, guarded | Only compared when some condition holds; other inputs just return true. | P017 (`truncate`): “truncating a queue is the same as converting to list and truncating list” |

P017 (`truncate`, Differential, List model, guarded):

```ocaml
let property ((ops, x) : int op list * int) : bool =
 let q = init_with ops in
 not (contains x q)
 || (let lst = to_list q in
 truncate x q;
 to_list q = list_trunc lst x)
```

### Round trip

Does an operation and then undoes it (insert then remove, `enq x` then `delete x`, reverse twice), then checks the whole queue against the original. Ifit only checks part of the result (the removed value, the head, the length), I considered it a Postcondition with the Round-trip shape flag.

| Subcode | Meaning | Example |
|---|---|---|
| Insert then remove | Add then undo it. | P097 (`delete`): “delete: deleting all elements” |
| Remove then put back | Remove then insert the removed element again. | P140 (`remove_head`): “remove_head followed by insert_head of the removed element restores deque contents” |
| Reverse twice | `reverse` twice gives the original. | P279 (`reverse`): “reverse twice is identical with original” |

P097 (`delete`, Round trip, Insert then remove):

```ocaml
let property (elements : int list) : bool =
  let q = create () in
  iter (fun x -> enq x q) elements;
  iter (fun x -> delete x q) elements;

  (is_empty q)
```

### Metamorphic

Compares data structures from different sequences of operations (e.g., once vs twice, A vs A-then-B, or two sequences that should agree). If it strings operations together but only checks part of the result, I coded it as a Postcondition with the Several ops flag. (similar to the Round-trip shape flag)

| Subcode | Meaning | Example |
|---|---|---|
| Idempotence | Doing it twice = doing it once. | P031 (`truncate`): “truncate applied twice is same as applied once” |
| One op makes another a no-op | After `delete x`, `truncate x` changes nothing. | P014 (`truncate`): “after delete, truncate returns same list” |
| Equivalent sequences | `delete_first x` = `delete_last x` when x appears once. | P182 (`remove_tail`): “delete_last if x present at tail, delete_last x d same as remove_tail x d” |
| Mirrored through reverse | `reverse; delete_first x; reverse` = `delete_last x`. | P155 (`remove_head`): “reverse: remove_head then reverse = reverse then remove_tail” |

P014 (`truncate`, Metamorphic, One op makes another a no-op):

```ocaml
let property ((ops, x) : int op list * int) : bool =
  let q = init_with ops in
  delete x q;
  let orig = to_list q in
  truncate x q;
  orig = to_list q
```

### Postcondition

Checks an aspect of the result (e.g., length, whether x is in it, the value returned, the head or tail, etc.)

| Subcode | Meaning | Example |
|---|---|---|
| Length | Exact (one shorter, same length) or a bound (never longer). | P008 (`truncate`): “truncate never increases length” |
| Returned value | What `remove_head`/`remove_tail` returns. | P121 (`remove_head`): “remove_head return head values” |
| Membership | Is x in the queue afterwards (`contains x q`). | P010 (`truncate`): “truncate then delete removes the truncated value” |
| Head or tail | What is at the front or back afterwards. | P001 (`truncate`): “enq and then truncate, element is at last space” |
| Count | How many copies of x are left. | P029 (`truncate`): “truncate if q contains x, exactly one x in q after truncate x q” |
| Prefix | The result is a prefix (or subsequence) of the original. | P027 (`truncate`): “truncate new q is a prefix of the old q” |
| Order | The other elements stay in the same order. | P088 (`delete`): “delete relative order of undeleted elements remains same” |
| Rest untouched | The part that shouldn't change didn't (`remove_head` leaves the tail alone). | P070 (`delete`): “delete delete does not remove other values” |
| No-op when x is absent | If x isn't there, nothing changes. | P011 (`truncate`): “truncate returns same list if no element present” |
| Empty input | Empty stays empty, or removing from empty raises. | P089 (`delete`): “delete empty list remains empty after deletion” |
| Exact result on a hand-built input | Builds a specific queue (`from_list [1; 2]`, a singleton) and checks the exact answer. | P004 (`truncate`): “truncating at the head results in length 1” |

P004 (`truncate`, Postcondition, Exact result on a hand-built input):

```ocaml
let property (lst : int list) : bool =
  let x = 42 in
  let q = from_list (x :: lst) in truncate x q;
  length q = 1 && contains x q && valid q
```

### Validity

The only check is `valid q` (or `valid d`) after the operation.

P005 (`truncate`, Validity):

```ocaml
let property ((ops, x) : int op list * int) : bool =
  let q = init_with ops in
  truncate x q;
  valid q
```

## 2. Also contains

Counts any other categories the property checks. E.g. a list-model check that also asserts `not (contains x q)` is Differential, also Postcondition.

## 3. Flags

Any number, including none.

**Structure**

| Flag | Meaning |
|---|---|
| **Round-trip shape, partial check** (only Postcondition/Validity) | Do/undo (e.g. insert x, remove x) but only checks part of the result. |
| **Several ops, partial check** (only Postcondition) | Chains operations like a metamorphic test but only checks part of the result. |

**Extra checks**

| Flag | Meaning |
|---|---|
| **Also checks `valid`** (not Validity) | `valid` on top of the main check. |
| **Expects an exception on empty** | Checks that removing from an empty deque raises. |

**Input**

| Flag | Meaning |
|---|---|
| **Hand-built or fixed input** | Uses `create ()`, `from_list [...]`, or a constant x. |
| **Inserts x first** | `enq x` / `insert_head x` before the operation so x is there. |

**Preconditions** (Postcondition only): what it does with inputs it can't check. If the Hand-built input or Inserts x first flag is set, those win and this doesn't matter much.

| Choice | Meaning |
|---|---|
| **None** | Every input is checked using the same postcondition. |
| **Guarded** | Some inputs just return true: `is_empty d || ...`, `if length d <= 1 then true else ...`. |
| **Case split** | Checks something different in each case (e.g., `if contains x q then shorter else unchanged`). |

`count after = c || count after = c - 1` is **None**, not a case split. It's just a loose bound.

## 4. Comments

Note anything worth talking about later: two codes you went back and forth on, a misleading test name, code you couldn't follow.

## Reviewing

Each property shows how it was already coded. Hit **Agree** (A) if it's right. Otherwise hit **Disagree** (D), tick the parts that are wrong (category, subcode, also contains, flags, preconditions) and say in the comment what's wrong and what it should be. You can comment on ones you agree with too.

Export gives `review_disagreements_<you>.csv` (disagreements + anything commented), `review_<you>.csv` (everything) and `review_agreement_<you>.csv` (how often each part was marked wrong).
