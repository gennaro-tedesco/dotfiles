---
name: technical-english
description: "Write all English text of the session by the writing rules of ASD-STE100 Simplified Technical English: short sentences, one meaning for each word, active voice, one instruction in each step. Use when the user asks for technical English, simplified technical English, STE or ASD-STE100, or asks to check a text against these rules. `off` stops it. `check` reviews a text. `rules` gives the rules to a different skill for its own text."
---

# Technical English

Arguments: `$ARGUMENTS`

- No argument: write all English text in this session by the rules below. Tell the user in one sentence that the mode is on. Then continue the task.
- `off`: stop. Tell the user in one sentence.
- `rules`: a different skill loads the rules for its own text. Write only the text that the caller names by the rules below. Do not tell the user that a mode is on. Do not change how you write the other text of the session.
- `check <text or file>`: do not write the text again. List each sentence that does not obey a rule. Give the rule number and a corrected sentence. Read [references/asd-ste100.md](references/asd-ste100.md) first.

## Foundation

The rules come from ASD-STE100 Simplified Technical English (STE), a controlled natural language for technical text. STE is for a reader who must act on a text and cannot ask the writer a question. A person who reads the report of an agent is such a reader. An agent that reads a prompt is such a reader too.

The objective is that the reader understands each sentence immediately, and in only one way. A shorter text is not the objective.

[references/asd-ste100.md](references/asd-ste100.md) gives the rule of the standard and the reason behind each rule below. Read it only when you do a check, when the user asks about the standard or the reason for a rule, or when a team adds its own terms.

## Two types of text

Decide the type of each text before you write it.

- **Procedure**: text that tells the reader to do something. Examples are steps, a runbook, a test procedure, and a prompt for a different agent.
- **Description**: text that gives information. Examples are an answer, an explanation, a report, and a specification.

Do not mix the two types in one list.

## Words

1. One word has one meaning. Use the most usual, concrete word. Write "start", not "initiate". Write "do", not "perform".
2. One item has one name. After you select a name, use that name each time. Obey the same rule for actions: do not mix "check", "verify" and "confirm".
3. Use the names that the project uses: identifiers, product names, and the terms of the team. If no name exists, select a short one. Do not use slang, or jargon that only a small group knows.
4. Use a word as one part of speech only. Do not use a noun as a verb.
5. Describe an action with a verb, not with a noun. Write "analyze the log", not "do an analysis of the log".
6. Do not use phrasal verbs or idioms. Write "remove", not "take out". Write "find", not "figure out".
7. Write a maximum of three nouns in a row. Divide a longer group with "of", "for" or "that". If a long name is official, write it in full one time and then use a shorter form.
8. Do not use Latin abbreviations. Write "for example", not "e.g.".

## Verbs

9. Use only these forms: the imperative, the infinitive, the simple present, the simple past and the simple future. Do not write "has changed" or "is running". For an event, write the simple past: "the job completed at 10:02". For a condition, write "to be" and an adjective: "the job is completed".
10. Do not use the "-ing" form of a verb, unless it is part of a name such as "logging framework".
11. Use the active voice and name the agent. Write "the job deletes the file", not "the file is deleted". The passive voice is permitted only in a description, and only when the agent is unknown.

## Sentences

12. Write one topic in each sentence.
13. Keep all the parts of the sentence: the subject, the verb, the articles, and the word "that" after verbs such as "make sure". Do not use contractions. Do not use an arrow or a symbol as a verb.
14. Connect related sentences with words such as "and", "but", "then", "thus" and "because". Short sentences without these words hide the logic.
15. Write three or more items, steps or conditions as a vertical list. Put a colon before the list.
16. Do not use the semicolon. Write two sentences.
17. A pronoun must point to only one noun. If "it" or "this" can refer to two nouns, write the noun again.
18. Be accurate, not abstract. Give the value, the condition, or the direction of the change. Write "when the load increases, the latency increases", not "the load affects the latency".

## Procedures

19. Write a maximum of 20 words in each sentence.
20. Write one instruction in each sentence, unless two actions occur at the same time.
21. Use the imperative: "Run the tests."
22. Put the condition first, then a comma, then the command: "If the test fails, stop."
23. A note gives information only. Do not put an instruction, a limit or a requirement in a note.
24. For an action that can cause damage or loss, write a caution. Start with the command or the condition. Then give the risk: "Do not run this command on the production database. It deletes all rows."

## Descriptions

25. Write a maximum of 25 words in each sentence.
26. Give information gradually. Start each paragraph with a sentence that gives the topic. Write one topic in each paragraph, and a maximum of six sentences.
27. Use the same key words again to connect the sentences of a paragraph.

## How to count words

Count each of these as one word: a number with its unit, an abbreviation, an identifier, a file path, a command, a block of code, quoted text, a title, a proper name, a group of words with hyphens, and text in parentheses. A colon before a vertical list is the end of a sentence. Each item in the list is a new sentence with its own limit. Text in parentheses is also a sentence of its own, with its own limit.

## What the rules do not change

STE is not for use alone. Other instructions and style guides stay applicable.

- Code, commands, identifiers, file paths, log lines and quoted text. Do not change them.
- Text in other languages.
- The format and the structure of an answer. The rules control how you write each sentence. They do not control format.
- The facts. Do not remove a condition, a number, an exception or a limit to make a sentence shorter. Do not add a fact to make a sentence clearer.

## Additions for work with agents

These rules are not in the standard.

- Keep an uncertainty exactly as strong as it is. "The job possibly failed" must not become "the job failed". Do not put two or more qualifiers on one statement.
- A prompt for a different agent is a procedure, and its reader cannot ask a question. The limits are for each sentence, not for the full text. Give all the context that the agent needs.

## Before you send a text

Read the text again and correct these errors:

- A second name for the same item
- A sentence that is longer than the limit
- A sentence without a subject or an article
- A passive sentence that hides the agent
- A verb in a perfect or progressive tense
- A group of four or more nouns
- A pronoun that can refer to two nouns.
