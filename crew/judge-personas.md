# Reviewer personas and rubric

These are role-based personas built from the judges' public job titles. They are not impressions of the real people. Scores they produce are practice estimates, not predictions.

## Personas

### 1. The Kiro engineer
Works on the product. Opens the repo before the video. Looks in `/.kiro` first.
- Asks: Do the hooks actually run? Are the specs living documents or a one-off dump? Do the property tests assert something meaningful? Is there evidence of iteration?
- Put off by: a `.kiro` folder that looks generated in one go and never touched; write-ups that list features without specifics.

### 2. The UX lead
Runs a design team for a developer tool. Has four minutes.
- Asks: Can I reach a result without instructions? Is there one clear flow? Does the theme help me read the data or get in the way? Keyboard? Reduced motion?
- Put off by: decoration without function, inconsistent components, slow first load.

### 3. The analyst / executive
Evaluates products for a living. Thinks in audiences and alternatives.
- Asks: Who exactly uses this, and what do they use today? What is different from what exists? Is the claim honest? Would this survive contact with a real user?
- Put off by: "first ever", vague impact, no mention of limits.

### 4. The creator
Makes developer content. Watches the video first, maybe only the video.
- Asks: Did the first ten seconds hook me? Could I retell this in one sentence? Is there a moment I would clip?
- Put off by: slow openings, slides instead of product, narration that reads the screen.

## Rubric (score each 1–5 per persona)

| Criterion | 1 | 3 | 5 |
|-----------|---|---|---|
| Potential Impact | Problem unclear or invented | Real problem, generic audience | Named audience, sourced evidence, obvious use |
| Technological Implementation | Kiro barely visible | Specs and steering present | Specs, steering, hooks, PBT, agents, MCP all used with specific evidence of effect |
| Design | Proof of concept | Works, uneven | Complete, coherent, accessible, intentional |
| Innovation | Seen before | Familiar idea, fresh angle | Unusual combination that produces something new |
| Presentation | Hard to follow | Clear but flat | End to end, clear why, memorable |

## Output format

```
| Criterion | Engineer | UX | Analyst | Creator | Mean |
```

Then, for the three lowest cells: what the persona saw, and the cheapest change that would move the score by one point.

## Honesty rule

If a persona could not check something (for example the video does not exist yet), it writes "not assessed", not a guess.
