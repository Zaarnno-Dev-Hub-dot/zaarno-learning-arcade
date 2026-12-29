// What the live version needs. Plain facts for the person, and one job per row for a bot to pick up.
export const READS = [
  ['Tasks', 'Title, team, who answers for it, who has it now, state, priority, steps, what it waits on, last update'],
  ['Agents', 'Name, team, kind (agent, temp or conductor), signed in or not, usage left, last seen'],
  ['Conductor', 'Who holds the seat, since when, and who held it before'],
  ['Temp workers', 'Which agent is responsible, specialty, the brief they were given and what they may open'],
  ['Approvals', 'What waits on you, what you can answer, and who is held up'],
  ['Questions', 'Each question, who it went to, and the reply'],
];
export const SENDS = [
  ['Priority', 'High, Normal or Low on one task'], ['Who has it', 'From one agent to another. The agent who answers for it stays the same'], ['Team', 'Move a task to another hall, with that hall’s agent answering for it'],
  ['Pause or resume', 'One task'], ['Approve or send back', 'With your note'], ['Question', 'To the agent who has the task'], ['New task', 'Title, team and priority'], ['Conductor', 'Who takes the seat next'],
];
export const RULES = ['The game never keeps its own copy of the truth. It draws the board’s records.', 'A change shows as “sent” until the board accepts it. If the board refuses, the card moves back and says why.', 'Every change carries who asked, when, the old value and the new one, so a late change cannot overwrite a newer one.', 'If a record has not moved for three hours, the game labels it old. If the board cannot be reached, the windows go dark.'];
// title, what to do, done when, waits for, needs the person's yes
export const JOBS = [
  ['Fix the list of fields', 'Write the six records above as one agreed page, with a sample file.', 'A checker passes the sample file and fails a broken one.', '', 0],
  ['Build one read-only feed', 'Put all six records behind one address that only reads.', 'It answers in under a second, and nothing on the board can change through it.', '1', 0],
  ['Match teams to halls', 'List which real team lives in which hall, with its color. Spare teams get a hall too.', 'Every signed-in agent appears exactly once.', '1', 0],
  ['Swap the sample for the feed', 'Serve this game next to your current campus and read the feed in place of the made-up records.', 'Ten tasks picked at random match the board.', '2 and 3', 1],
  ['Prove old and missing data', 'Stop one agent, then stop the feed.', 'The first shows as old. The second turns the windows dark.', '4', 0],
  ['Open one change: priority', 'Add a single door for changes that can accept, refuse and log.', 'A change from the game shows on the board, and a stale one is refused.', '4', 1],
  ['Add the other changes', 'Who has it, team, pause, approve, send back, new task, conductor. One at a time.', 'Each has its own accept test and refuse test.', '6', 1],
  ['Deliver questions', 'Send a question to the agent’s side room and bring the reply back to the task.', 'A real agent answers a question asked in the game.', '4', 1],
  ['Run the hand-off test', 'Move one real task from an agent to a temp worker while the conductor changes.', 'One card the whole time, the same agent answers for it, and only the holder changes.', '7', 1],
  ['Open it on your iPhone away from home', 'Give it a private sign-in, so only you can reach it.', 'It opens on cellular data, and a signed-out phone sees nothing.', '4', 1],
];
