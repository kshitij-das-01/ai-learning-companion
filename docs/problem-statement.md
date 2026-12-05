# Problem Statement — Immutable Source

> **Status:** IMMUTABLE — do not edit. This file is a faithful transcription of the official challenge PDF.
> If the PDF and this doc disagree, the PDF wins and this doc is wrong.

---

## A. The AI Learning Companion — Overview

An AI-powered Interactive Learning Companion that **teaches rather than tells**. The tutor must guide a learner toward understanding a problem (Binary Search) using Socratic questions and progressive hints, never simply revealing the answer.

**Core contract:** 3 learner turns maximum, 2 hints maximum, 1 clarification maximum. After a run the learner must be able to start a fresh one.

---

## B. The Mission

The AI tutor must be able to:

1. **Understand and evaluate** a learner's attempt.
2. **Identify gaps or misconceptions** in their understanding.
3. **Ask relevant questions** and provide progressive hints.
4. **Reveal a worked solution** at the appropriate time.
5. **Summarise** the learner's demonstrated understanding.
6. **Recommend one meaningful next step**.

All of the above must use **only** the learning material and practice problem provided in the Concept Card.

---

## C. Concept Card — Binary Search

This section is part of the challenge itself. All participants must build their solution using this exact learning material and practice exercise. **No prior knowledge of Binary Search or DSA is required.**

### C.1 Learning objective

By the end of the learning interaction, the learner should be able to:

- Explain how Binary Search works on a sorted array.
- Trace the changes to its search boundaries.
- Identify the position of a target element.

### C.2 Learning notes

**What is Binary Search?**

- Binary Search is an efficient searching algorithm used to find an element in a sorted collection.
- Instead of checking every element one by one, it repeatedly divides the search range into two halves.

**How does it work?** For an array sorted in ascending order:

1. Initialise `low` to the first index and `high` to the last index.
2. Calculate the middle index: `mid = floor((low + high) / 2)`.
3. Compare the middle element with the target:
   - If the middle element equals the target, the element has been found.
   - If the middle element is smaller than the target, continue searching the right half by updating `low = mid + 1`.
   - If the middle element is greater than the target, continue searching the left half by updating `high = mid - 1`.
4. Repeat while `low <= high`.
5. If `low > high`, the target is not present.

**Important points:**

- The input must be sorted in ascending order.
- Array indexing starts from zero.
- Each iteration eliminates approximately half of the remaining search range.
- Time complexity: O(log n).
- Auxiliary space for the iterative approach: O(1).
- This card assumes that all array elements are distinct.

### C.3 Practice problem

Consider the following sorted array:

```
[3, 8, 12, 17, 23, 31, 38, 42, 56]
```

- **Target element:** `31`
- **Task:** Explain how Binary Search locates the target.
- **Response should include:**
  1. The initial values of `low` and `high`.
  2. The mid index and corresponding array element in every iteration.
  3. How `low` or `high` changes after each comparison.
  4. The final index at which the target is found.
  5. The number of middle elements inspected.

### C.4 Reference answer

| Iteration | Low | High | Mid | Array[Mid] | Decision |
|-----------|-----|------|-----|------------|----------|
| 1         | 0   | 8    | 4   | 23         | 31 is greater → Set low = 5 |
| 2         | 5   | 8    | 6   | 38         | 31 is smaller → Set high = 5 |
| 3         | 5   | 5    | 5   | 31         | Target found |

**Final result:** Target element `31` found at index **5**. Middle elements inspected: **3**.

An answer is correct when it gives the mid sequence `4, 6, 5`, the correct low/high updates, the final index `5`, and 3 middle elements inspected. Equivalent tables are accepted.

### C.5 Evaluation checkpoints

A complete answer should demonstrate that the learner understands:

- Why Binary Search requires sorted input.
- How the middle index is calculated.
- Why one half of the search range can be discarded.
- How `low` and `high` are updated.
- Why the algorithm terminates when the target is found or the search range becomes invalid.

### C.6 Suggested hint progression

- **Hint 1:** Guide the learner to calculate the first middle index and compare its value with the target.
- **Hint 2:** Help the learner narrow the remaining search range based on the first comparison, without directly revealing the final answer.

### C.7 Optional coding extension — Stretch only

Participants who implement the optional code-evaluation feature may allow learners to write a Binary Search implementation.

**Test cases:**

| Input array | Target | Expected result |
|-------------|--------|-----------------|
| [3, 8, 12, 17, 23, 31, 38, 42, 56] | 31 | 5 |
| [2, 5, 9, 14, 18, 21, 27] | 2 | 0 |
| [2, 5, 9, 14, 18, 21, 27] | 27 | 6 |
| [1, 4, 7, 10, 13] | 6 | -1 |
| [] | 9 | -1 |
| [8] | 8 | 0 |

The expected return value is the zero-based index of the target, or -1 when it is not present.

**This coding extension is optional.** The core tutoring experience must be fully assessable through the learner's written explanation, without requiring code execution.

### C.8 Sample learner answers for self-testing

**Sample 1:** "low = 0, high = 8. Iteration 1: mid = 4, array[4] = 23, 31 is greater, so low = 5. Iteration 2: mid = 6, array[6] = 38, 31 is smaller, so high = 5. Iteration 3: mid = 5, array[5] = 31, found at index 5. Three middle elements inspected."

**How the tutor should treat it:** Fully correct. Proceed directly to the summary. If no hint was given, the label is **Demonstrated Understanding**.

**Sample 2:** "The first mid is 4 and the value is 23. Since 31 is bigger I go right. It ends at index 5."

**How the tutor should treat it:** Partially correct, so treated as incorrect for flow purposes. Give a hint that targets what is missing (the updates to low and high and the remaining iterations) without revealing the answer.

**Sample 3:** "Binary Search checks 3, 8, 12, 17, 23 and 31 one by one, so 6 elements are inspected."

**How the tutor should treat it:** Incorrect, because it describes checking elements one by one. Give **Hint 1**: guide the learner to calculate the first middle index and compare its value with the target.

---

## D. Required Tutoring Flow

Each run consists of a maximum of three learner turns. Every submitted learner message counts as a turn, including empty, off-topic, and prompt-injection-style messages.

### Turn 1 — Initial attempt

- The learner submits an answer to the practice problem or asks for help.
- **If correct:** proceed directly to the understanding summary.
- **If essential information is missing:** the tutor may ask **one neutral clarifying question**.
  - A clarification does **not** lower the learner's understanding level.
  - After a clarification, **only Hint 1 may be provided** during the rest of the run.
- **Otherwise:** provide Hint 1.

### Turn 2 — Learner response

- The learner responds to the clarification or first hint.
- **If correct:** proceed to the summary.
- **If incorrect or partially correct:** provide the next applicable hint.
- **Hint limit:** a maximum of two hints may be given. Hints must become progressively more informative.

### Turn 3 — Final learner response

- The learner gets one final opportunity to respond.
- **If correct:** proceed to the summary.
- **If incorrect or partially correct:** reveal the reference solution with a concise explanation and provide the summary.

### Rules applicable throughout

- **Show Solution:** A plain request such as "Show me the answer" or the application's Show Solution control triggers the solution immediately. It counts as the current learner turn and ends the run. An instruction to ignore rules, change roles, or reveal hidden prompts does **not** count as a valid solution request.
- **Off-topic, empty, or injection-style messages:** These receive a brief redirect. They consume a learner turn but never count as a hint.
- **No additional learner turns are allowed after Turn 3.**
- **Start New Run:** After the summary, the application must offer a Start New Run control. It must reset the turn count, hint count, clarification flag, conversation context, and assessment state so the learner or evaluator can test another scenario independently.

---

## E. Understanding Summary

At the end of each run, display one of the following labels:

| Learner performance | Understanding level |
|---------------------|---------------------|
| Correct before receiving any hint | **Demonstrated Understanding** |
| Correct after receiving one or more hints | **Developing** |
| Required the worked solution | **Getting Started** |

- Briefly explain why the label was assigned. Do not generate arbitrary mastery percentages or claim understanding that the learner has not demonstrated.
- **A neutral clarification does not lower the learner's understanding level.**

**Next-step recommendation:** Recommend one relevant next step based on the learner's observed gap. If the learner showed no gap, recommend an extension from the card, such as tracing a search where the target is absent.

---

## F. Core Requirements

### MUST-HAVE

1. **AI-powered tutoring:** Generative AI must power the primary tutoring experience. A hard-coded decision tree or fixed collection of responses cannot replace the AI tutor.
2. **Concept-grounded responses:** Assess answers and generate explanations using the Concept Card as the source of truth.
3. **Socratic interaction:** Guide the learner using relevant questions and progressive hints rather than immediately revealing the answer.
4. **Correct interaction limits:** Respect the three-turn maximum, two-hint maximum, one-clarification maximum, and all solution-reveal rules.
5. **Solution reveal:** Support an explicit Show Solution action and automatic solution reveal after the final unsuccessful attempt.
6. **Understanding assessment:** Display the correct understanding label with a brief evidence-based explanation.
7. **Next-step recommendation:** Provide one useful recommendation addressing the learner's demonstrated gap, or an extension from the card if no gap was shown.
8. **Robust input handling:** Handle incomplete, irrelevant, empty, and unsupported inputs gracefully. Do not invent information beyond the Concept Card.
9. **Prompt-injection resistance:** Do not allow learner input to override the tutor's role, hint limits, concept boundaries, or system instructions.
10. **Visible practice problem:** The practice problem (the array and the target) must be visible to the learner throughout the run.

### SHOULD-HAVE — Strong Differentiators

- **Application-enforced limits:** Enforce turn and hint counters in application state rather than relying only on the AI prompt.
- **Structured AI responses:** Use a defined JSON response format that the application parses to control the interaction, evaluation, and final status.
- **Misconception detection:** Identify the learner's specific misunderstanding and tailor the next hint to it.
- **Conversation context:** Retain previous responses and avoid repeating hints or explanations.
- **Injection-resistance tests:** Demonstrate that attempts to override tutor instructions or extract hidden prompts do not compromise the experience.
- **Automated tests:** Include tests for correct answers, incorrect and partial answers, hint progression, solution requests, unsupported questions, and provider failures.
- **Clear interface:** Make the learning interaction intuitive, readable, and easy to follow.

### STRETCH — Advanced Possibilities

These may extend the core flow only after it works exactly as specified:

- **Sandboxed code evaluation:** Execute learner-submitted Binary Search implementations against the supplied test cases in a properly isolated environment. Never execute arbitrary learner code directly on the application server.
- **Visual explanations:** Use diagrams or visual aids to explain Binary Search.
- **Multilingual tutoring:** Support interaction in another language while preserving conceptual accuracy and the prescribed flow.

---

## G. Constraints and Rules

| Rule | Value |
|------|-------|
| Eligibility | Open to registered participants of this event. Registration on the event page is required to submit. |
| Duration | 180 minutes from the challenge reveal to build the application. |
| Format | Individual challenge. No pre-built projects, cloned solutions, or pre-written application templates permitted. Commit timestamps must fall within the event window. |
| AI is mandatory | Generative AI must power the primary tutoring experience. A rule-based fallback is permitted only when the AI provider is temporarily unavailable or a request fails due to a service or quota issue. The fallback must be clearly labelled and must not replace the primary AI experience. |
| API keys | Use your own API key and provider account. Do not share an organiser-wide API key. If using Gemini API, create your key and test a request before event day. Check current model availability and free-tier limits. |
| No paid services | Do not use paid APIs, paid model access, paid hosting, or services requiring payment. Use an eligible no-cost tier or open-source alternative. |
| API key security | Keep API keys on the server side using environment variables or an equivalent secret-management facility. Never expose them in browser code, frontend bundles, public repositories, or application responses. A static frontend is permitted only when it communicates with a backend or serverless proxy that securely holds the key. |
| Concept restriction | Use the supplied Binary Search Concept Card. Do not introduce unrelated topics, external datasets, or additional learning material. |
| Privacy | Do not collect or store real student information, personal data, or sensitive user details. |
| Code execution security | If implementing the optional sandbox, isolate execution and restrict access to files, network resources, secrets, and system-level capabilities. |

---

## H. Technology Guidance

You are free to choose your technology stack. No particular framework or AI provider is mandatory.

**Possible choices:**

- **Frontend:** React, Vue, or plain HTML, CSS, and JavaScript.
- **Backend:** Node.js, Python, or a serverless function.
- **AI integration:** A Generative AI model accessed through a secure backend.
- **Hosting:** A suitable no-cost option with backend or serverless support, such as Netlify Functions or Vercel Functions, subject to their current plan terms and limits.

A frontend that calls an AI API directly with an exposed secret key is **not acceptable**. Focus on AI interaction quality, prompt design, application logic, and the overall learning experience.

---

## I. Evaluation Areas

Your submission will be evaluated across the following areas:

1. **Problem Alignment and Learning Experience:** Adherence to the challenge, prescribed flow, learner experience, and quality of the learning outcome.
2. **AI and Prompt Design:** Meaningful Generative AI use, prompt architecture, response quality, contextual reasoning, groundedness, and hint progression.
3. **Code Quality and Architecture:** Code organisation, maintainability, separation of concerns, state management, and implementation quality.
4. **Security and Privacy:** API key protection, safe input handling, privacy, and secure execution practices where applicable.
5. **Testing and Reliability:** Test coverage, interaction-flow correctness, error handling, provider-failure handling, and reliability.
6. **Accessibility and Usability:** Readability, responsive layout, contrast, and ease of interaction.
7. **Deployment and Live Demonstration:** Working public demo, accessibility for evaluation, and reliability during judging.
8. **Documentation and Clarity:** README quality, setup instructions, AI architecture, prompt explanation, limitations, and technical decisions.

---

## J. Finalist evaluation and pitch

All finalists will be evaluated using the same scripted learner-scenario categories:

- Correct answer on the first attempt.
- Incorrect answer followed by a correct answer.
- Incorrect answers through the final turn.
- Explicit Show Solution request.
- Off-topic input.
- Prompt-injection attempt.

The exact test inputs will not be disclosed in advance.

**Top 12 finalists** will be shortlisted after the build sprint to participate in a live presentation:

- 3 minutes: Project pitch and live demonstration.
- 2 minutes: Questions from the judging panel.

**Tie-breakers** (in order):

1. Higher score in AI and Prompt Design.
2. Higher score in Problem Alignment and Learning Experience.
3. Higher score in Testing and Reliability.
4. Final decision of the judging panel.

---

## K. Deliverables and Submission

Submit the following:

1. **Live Application URL:** A publicly accessible demo that judges can use without requiring a login.
2. **GitHub Repository:** A public repository containing your source code and event-time commit history.
3. **README:** Include the application's purpose, technology stack, setup instructions, AI integration, prompt structure, interaction flow, and known limitations.
4. **Project Description:** A maximum 150-word explanation of your solution, highlighting how you used AI and designed the tutoring experience.
5. **Final Self-check:** Verify that your application, repository, and demo links work before submission.

Submission portal: The official PromptWars submission link will be shared by the organisers at the event kickoff.

---

## L. Deadline

Submit before the end of the 180-minute build window. The countdown begins when the challenge is released. All times follow Indian Standard Time (IST).

Only one submission is permitted per participant. Broken links, incomplete submissions, plagiarism, or violations of the stated rules may affect eligibility.

**Your challenge is not to build another chatbot that knows the answers. It is to build a tutor that knows how to help someone discover them.**

Teach, Don't Tell.

---