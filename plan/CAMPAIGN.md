# AI Atlas | The second bell

**Campaign design · 26 December 2026** · [Master plan](MASTER_PLAN.md) · [Bellwood Road chapter](BELLWOOD_ROAD.md) · [Build order](BUILD_PLAN.md) · [Written curriculum](CONTENT_INDEX.md)

**Playable now** · Emberfall, Bellwood Road, and an end-to-end version of The Second Bell. Every numbered lesson has an encounter and a Library entry with its five depths. The launch house leads to the first region. The journal offers side quests and the ferry return. The campaign ends at Become the Sage.

**Quest catalogue** · Four acts, fourteen regions and 115 full lesson encounters. The source ID links each encounter to its original volume. The story paths form the shorter route. Every encounter is a broken Python spell with a drawing of what the player’s own version does. The table says what the player repairs and what the checks demand, and the Library searches these descriptions. In the Library, every lesson includes its original notes, equations, research and examples.

[Act I · The bell that forgot](#act-i--the-bell-that-forgot) · [Act II · The drowned archive](#act-ii--the-drowned-archive) · [Act III · The city of borrowed voices](#act-iii--the-city-of-borrowed-voices) · [Act IV · The second bell](#act-iv--the-second-bell)

## Prologue · Emberfall

Keep the opening exactly where the action starts. Cast the first spell, catch the changing imp, adapt to the swarm, survive the burning stair, then train the ward and cross Traptrix’s bridge. Traptrix is waiting on the far side, and he tests all of it. An optional moon wisp can light secrets. The innkeeper’s welcome is a checkpoint. The next danger comes to the table while the player's boots are still wet.

## Act I · The bell that forgot

At the inn a courier puts down two bowls for one guest. She cannot remember her brother's name, though his muddy boots are by the fire. Every time the bell rings, the valley loses a little more of its memory. Sage remembers writing the bell's first spell. The last page of the spellbook has been torn out.

Play [Bellwood Road](BELLWOOD_ROAD.md) before the first region. The courier, Nia, becomes the party's route finder. Players who already know Python can demonstrate the same skills in the caravan rescue and return for the optional stories. On the road, the player learns that recording what actually happened can keep a memory alive.

### 0 · The Launchpad

**Story path** · 0.1 → 0.3 → 0.5. The caravan’s tracks have vanished from the road. Nia can only see them in the reflection of an old copper plate at the ruined launch house. Fix the plate, and it becomes your first travel map.

[Source volume](../volumes/Part0_Prerequisites_Tooling.md)

| Lesson | Quest | What the player does | How the game checks it |
| --- | --- | --- | --- |
| 0.1 Python for ML | The Lantern Array | Light a row of road lamps by adjusting their readings with one array operation. | A second row has a different length. Every lamp gets the correct offset, including the two dim ones. |
| 0.2 PyTorch Fundamentals | The Tin Familiar | Build a tiny trainable compass from a prepared tensor kit and update its weights. | Show the loss before and after. Resetting the gradients keeps yesterday's direction out of the next step. |
| 0.3 Tensor Manipulation | The Folded Road | Refold a stack of map tiles and swap two axes to line up the river. | A marker stays at the right coordinate when the batch size changes. A reshape alone scrambles its route. |
| 0.4 The Research Ecosystem | The Mapmaker’s Footnote | Trace a miraculous travel claim through a poster, a paper and a correction. | Identify the comparison that actually ran and mark the stronger claim unsupported. |
| 0.5 Experiment Tooling | The Twice-Lost Wagon | Record inputs, random seed and tool versions before a storm. Replay Nia’s route. | The supplied deterministic simulator reproduces the trace. A changed input produces a visible difference. |
| 0.6 Environment & Hardware | The Last Packhorse | Count the four loads that training always carries, then fit the largest batch beside them. | The batch fills the pack without going over. A pack too small for the four loads gets a batch of 0. |

**Exit and return** · The copper plate shines on the wall and shows the way across the river. At the harbor, reconstruct a failed crossing with a changed seed and one missing input. A backward tile reveals a second reflection and the first scrap of Sage’s page.

### 1 · Mathematical Isles

**Story path** · 1.1 → 1.2 → 1.5. Fog covers the harbor. “I can hear my dock,” says the ferryman. “Trouble is, I can hear two of it.” Find the real one, and the ferryman will take Nia across.

[Source volume](../volumes/Part1_Mathematical_Foundations.md)

| Lesson | Quest | What the player does | How the game checks it |
| --- | --- | --- | --- |
| 1.1 Linear Algebra | The Vector Gate | Aim two signal receivers, one a quarter turn from the other, to pick out the real quay among the docks in the fog. | Match both dot products. A dock that fits only one reading is turned away. |
| 1.2 Calculus | The Sloping Lake | Send a paper boat downhill on an invisible surface. Measure the change along each bank. | Predict a descent direction and confirm a sufficiently small step lowers the height on a new slope. |
| 1.3 Probability & Statistics | The Siren’s Coin | Combine a rare distress call with a lookout’s false-alarm record. Send a rescue boat where it helps. | Use the underlying event rate and both conditional rates. A changed base rate changes the decision. |
| 1.4 Information Theory | The Shortest Warning | Fit storm warnings on a strip of bark by giving common signals shorter codes. | Each code is as long as its warning’s share allows, so no code runs into another. A warning that always comes needs no bits. |
| 1.5 Optimization | The Tide Eater | Adjust a runaway tide winch with repeated slope readings. Choose the step size. | Reach the marked depth without bouncing past it on a second surface. Record the failing large step. |
| 1.6 Numerics & Floating Point | A Thousand Suns | The brightest lamps overwhelm the dial. Shift every score before calculating the light shares. | Return finite normalized weights on extreme inputs and preserve ordinary ratios. |

**Exit and return** · The false docks fade, and the real one holds still. In the vault, replace the tide winch with a model update and judge the learning rate from a trace.

### 2 · Machine Learning Lands

**Story path** · 2.1 → 2.5 → 2.6 → 2.8. A frost oracle has guessed every past winter perfectly. But the villages that trusted it are buried in snow. Find out why it fails, and free the valley from **The Eternal Winter**.

[Source volume](../volumes/Part2_Machine_Learning_Foundations.md)

| Lesson | Quest | What the player does | How the game checks it |
| --- | --- | --- | --- |
| 2.1 The Learning Problem | The Frost Oracle | Choose a frost rule from example harvests. Pay for missed frosts and wasted covers. | Minimize the published loss on a sealed season. Show why the lowest training loss can deceive. |
| 2.2 Learning Paradigms | The Four Apprentices | Meet four sources of feedback. Then build the fourth apprentice’s own drill by hiding notes and grading the guesses. | The puzzle hides only the chosen notes, the answers come from the recording itself, and every wrong guess counts as a miss. |
| 2.3 Bias-Variance Tradeoff | The Shape of Snow | Grow one tree per resample of the harvest. Measure how far the average guess leans and how much the guesses scatter. | Report squared bias and variance separately, including trees that all agree on the wrong depth. |
| 2.4 Regularization | The Hedge Witch | Trim the oracle’s weights with an L2 penalty and with AdamW’s decay. Then stop its training early. | Show how the two trims differ under Adam. Keep the weights from the best validation round, even when later rounds ran. |
| 2.5 Data Splits & Validation | Tomorrow’s Almanac | Remove tomorrow’s outcome from today’s inputs and split duplicate farm records by group and time. | Every feature existed at dispatch and no forbidden group crosses the split. |
| 2.6 Evaluation Metrics | The Last Blanket | Set an alarm threshold with only six blankets. Inspect missed homes and false alarms by name. | Meet the posted rescue target within stock. A high-accuracy rule that ignores rare frosts fails. |
| 2.7 Classical Models | The Orchard Jury | Let jurors speak in turn, each correcting what the jury still gets wrong about every tree. | Match the final guesses on new orchards, with other jurors and other learning rates. |
| 2.8 Representations & Embeddings | The Wolf in Wool | Represent tracks by gait and stride. Find a missing lamb among snow-covered wolves. | Recover the lamb from a changed description when coat color no longer helps. |

**Exit and return** · The snow melts, and the villages dig themselves out. It takes detecting the date shift, refitting on permitted data and passing the future-season loss bound. A sheep trail opens the pack market. Revisit the same false-alarm tradeoff when city bells begin ringing at night.

### 3 · Neural Territories

**Story path** · 3.1 → 3.2 → 3.3 → 3.7 → 3.8. Traptrix left you his cracked visor. Inside it is the ward you trained at the bridge. Learn how it works before **The Vanishing Giant** reaches the village.

[Source volume](../volumes/Part3_Deep_Learning_Foundations.md)

| Lesson | Quest | What the player does | How the game checks it |
| --- | --- | --- | --- |
| 3.1 The Neuron & the MLP | The General’s Visor | Rebuild the two-gem ward. Trace inputs, weighted sums and hidden outputs for each pair. | Distinguish a single linear boundary from a successful nonlinear ward on new brightness pairs. |
| 3.2 Activation Functions | The Sleeping Gate | Swap the hidden activation and watch which lights go dark or saturate. | Find an input where the choices differ and restore a useful response on both sides of the gate. |
| 3.3 Backpropagation | A Message Backward | Carry the final error backward through two connected crystals. Correct one weight. | Match the reference derivative and a small finite difference away from a kink. |
| 3.4 Weight Initialization | The Nursery of Sparks | Scale random draws by the number of wires into each lamp. | Match the ReLU scale for narrow and wide lamps. Every weight keeps its own draw, so no two lamps start as copies. |
| 3.5 Normalization | The Bell Choir | Normalize the chant over the intended axes. Replay it with a louder neighboring singer. | Match expected moments within tolerance and preserve the intended independence between voices. |
| 3.6 Regularization in DL | The Missing Torch | Train with occasional missing torches and restore the full path at evaluation. | Pass a fresh corruption test and avoid accidental training-mode randomness in the final trial. |
| 3.7 Training Mechanics | The Smith’s Rhythm | Put a forward pass, loss, gradient reset, backward pass and update into a working forge cycle. | Reproduce two reference updates. Catch a deliberately accumulated gradient. |
| 3.8 Gradient Pathologies | The Vanishing Giant | Locate the first layer that loses the rescue signal. Try a bypass or a better initialization. | Restore usable gradients and improve the unseen rescue task under the same step budget. |
| 3.9 CNNs | Tracks on the Wall | Slide a small learned stencil over a mural to find a mark in different positions. | Recover coordinates on shifted murals and account for stride and boundary padding. |
| 3.10 Sequence Models (Pre-Transformer) | The Night Watch | Pass a changing state down a row of sentries. Decide when to reset the memory. | Recall an early signal after a delay without carrying a previous traveler into the next sequence. |
| 3.11 Word Embeddings | The Lost Dialect | Compare the neighbors of words in two villages’ songs to find which ones mean the same. | Choose the word that shares the most neighbors on unseen songs, counting each neighbor once. |

**Exit and return** · The giant kneels, and its back becomes a staircase. Its last step bears the same seal as Sage’s notebook. Take the working ward to the next island and diagnose a new failure with the visor hidden.

## Act II · The drowned archive

The silver bell was made to save voices during a flood. A second bell beneath the capital now repeats the loudest voice until all the others disappear. The party must carry an unaltered message from the harbor to the palace. The innkeeper sends a sealed letter with a blank address.

### 4 · Transformer Empire

**Story path** · 4.1 → 4.2 → 4.3 → 4.4 → 4.7 → 4.8 → 4.9. A sealed letter has to cross the empire, and a night convoy will carry it. But the watchman won’t trust you with the convoy yet. First, he says, show me you can aim a lamp.

[Source volume](../volumes/Part4_Transformer_Architecture.md)

| Lesson | Quest | What the player does | How the game checks it |
| --- | --- | --- | --- |
| 4.1 Tokenization | The Word Toll | Split a multilingual passphrase into tokens using the harbor’s supplied vocabulary. | Reconstruct the original under the stated encoding and fit the toll for a second phrase. |
| 4.2 Embeddings | The Echo Archive | Find a boat by the direction of its echo among louder ones. | The right direction wins even when a louder distractor changes the magnitude. |
| 4.3 Positional Encoding | The Backward Procession | Attach positions to two chants with the same words in different orders. | Separate their meanings using order and verify the selected position rule on a shift. |
| 4.4 Attention | The Silent Lighthouse | Scale the lighthouse scores as key width changes. Follow a split beam into the hidden heads chamber. | Match the trusted attention result on multiple shapes. On return, distinguish width from tower count. |
| 4.6 The Feed-Forward Network (FFN) Block | The Glassblower | Apply the same two-layer feed-forward transformation to each traveler’s token. | Changing one row changes only that row in this isolated stage. Preserve the final width. |
| 4.7 Residuals, Normalization & the Full Block | The Relay Forge | Route the original signal around each update. Silence the updates and listen. | Preserve the input in the supplied pre-norm block and match a nonzero reference case. |
| 4.8 Architecture Families | The Last Transmission | Seal the decoder against future messages. Then choose an encoder or decoder for the next dispatch. | Future changes cannot influence earlier outputs under the causal mask. A full-context task keeps its permitted links. |
| 4.9 Autoregressive Generation & the LM Head | The Unfinished Oath | Feed each predicted word back in as the next input until the stop word. | Match every link of the chain. Stop at the marker or the stated length cap. |
| 4.10 Parameters & Memory Accounting | The Weight of a Word | Load a checkpoint on a ferry with shared crates and limited space. | Count shared weights once. Budget parameter bytes separately from runtime storage. |
| 4.11 Context Window | The Missing First Line | Reserve response space, drop the oldest lines and keep the first line that names the recipient. | Keep the only passage naming the recipient and fit the actual token budget. |

**Exit and return** · The sealed letter reaches the capital, and its blank address fills in: “To whoever rings second”. A patrol tests 4.4 again. Keep 4.5 as a discovery inside that lesson.

### 5 · Language Modeling Reach

**Story path** · 5.1 → 5.2 → 5.7 → 5.8. The capital’s mechanical scribes copy whatever makes the bell louder, true or not. Train a small scribe of your own. It will finish damaged letters and catch a score that somebody faked.

[Source volume](../volumes/Part5_Language_Modeling_Pretraining.md)

| Lesson | Quest | What the player does | How the game checks it |
| --- | --- | --- | --- |
| 5.1 The Pretraining Objective | The Scribe’s Blindfold | Move each target one step ahead and hide the future from the scribe. | Match next-token loss on two short sequences with padding excluded. |
| 5.2 Pretraining Data | The Flooded Press | Drop pages that copy the sealed evaluation folio or a page already kept. | Catch near copies by the words they share, and keep the surviving pages in order. |
| 5.3 Data Mixtures & Curriculum | The Fisherman’s Vocabulary | Balance market, legal and sailing texts under one training budget. | Every pile gets its share of the budget in whole letters, however long its letters run. |
| 5.4 Scaling Laws | The Price of Ink | Fit a scaling curve to two trials, above a floor no scribe can beat. | Predict the loss at an ink neither press tried, and never forecast below the floor. |
| 5.5 Emergent Abilities | The Miracle Broadside | Compare exact-answer and partial-credit scores on the same small and large scribes. | Show how the apparent jump changes with the metric and limit the conclusion to the evidence. |
| 5.6 Distributed Training | Three Printing Houses | Divide a training step across three presses. Coordinate updates under a shipping limit. | Match a single-process reference within tolerance while accounting for uneven batch sizes. |
| 5.7 Training Stability | The Ink Flood | Trace a diverging loss to a damaged batch or unstable step and recover a checkpoint. | Finish within the retry allowance with finite loss and a complete recovery log. |
| 5.8 Base-Model Evaluation | The Blind Examiner | Audit the champion’s perplexity claim using compatible texts, tokenization and loss units. | Compute the reference score and reject an incomparable or contaminated contest. |

**Exit and return** · The repaired press prints a seal that Nia knows, because it belongs to her family. Trade a clean copy for passage to the palace, then audit a different scribe whose vocabulary has changed.

### 6 · Alignment Frontier

**Story path** · 6.1 → 6.2 → 6.3 → 6.4 → 6.5 → 6.12. A herald earns a coin each time someone answers an alarm. Now the city is full of receipts, and nobody is putting out the fires. Rewrite the herald’s orders and face **The False Prophet**.

[Source volume](../volumes/Part6_Post_Training.md)

| Lesson | Quest | What the player does | How the game checks it |
| --- | --- | --- | --- |
| 6.1 The Base-to-Assistant Gap | The Runaway Herald | Write a page of examples that leads a text continuer to answer a request for directions. | Follow the examples’ pattern exactly and end where the answer has to begin. |
| 6.2 Supervised Fine-Tuning | Lessons at Court | Pair requests and demonstrations. Mask the prescribed portions of the training conversation. | Only the assistant’s tokens keep their labels, whatever order the turns come in. |
| 6.3 Minimum RL Background | Coins on the Stair | Weigh a coin now against a rescue several steps later. | Compute the discounted return of every stair under changed rewards and discounts. |
| 6.4 Preference Data | The Split Council | Collect pairwise preferences with reversed presentation order and room for ties. | Credit the answer that was chosen, whichever seat it sat in, and leave ties as ties. |
| 6.5 Reward Modeling | The Flattering Mirror | Test a preference scorer on every pair, then on the pairs where the longer answer was the worse one. | Report both accuracies, so a good average cannot hide a weakness for long, flattering answers. |
| 6.6 RLHF | The King’s Reward | Move a tiny policy toward higher reward while limiting drift from a reference. | Match the new habits for loose and firm limits. They still add up to 1, and an act the reference never takes stays at 0. |
| 6.7 RLAIF & Constitutional AI | The Charter of Mercy | Use written principles to critique and revise a guard’s orders. | Apply the clauses in order, each to what the last one left, and keep every other line. |
| 6.8 Direct Preference Methods | The Two Scrolls | Adjust relative preference for accepted and rejected answers against a fixed reference. | Match the supplied pairwise objective and its direction when the preference reverses. |
| 6.9 Sampling-based Methods | The Audition | Generate candidate routes, check each and keep a working one within the allotted rolls. | Beat the supplied one-sample result without selecting a route the checker rejected. |
| 6.10 Reasoning & RLVR | The Counterfeit Medal | Find a plan that earns a badge without rescuing anyone. Repair the task checker. | Reject the planted shortcut and accept two distinct valid solutions on unseen layouts. |
| 6.11 LLM-as-a-Judge | The Judge’s Twin | Blind a judge to names and swap answer order. Compare with adjudicated outcomes. | Detect a systematic bias and refer tied or uncertain cases for review. |
| 6.12 Alignment Concepts | The False Prophet | Replace applause as the city objective. Ground the herald’s claims in actual dispatch records. | Rescue verified households, decline unsupported calls and expose one failure of the old objective. |

**Exit and return** · The court opens its records, and one receipt shows that someone is paying the city to forget. Later reuse the objective when a messenger wins by delivering the same parcel twice.

## Act III · The city of borrowed voices

The palace kept only what fit in its archives. A guild sold everyone the same shortcut, discarding slow, uncertain or unpopular accounts. Each rescued witness changes who is present at the final hearing. All essential testimony has a solo route.

### 7 · Inference and Serving Coast

**Story path** · 7.1 → 7.2 → 7.3 → 7.5 → 7.9. Hundreds of village bells are ringing at once. Each one needs an answer, and fast. Get the first warning out before **The Memory Devourer** swallows the whole line.

[Source volume](../volumes/Part7_Inference_Decoding_Serving.md)

| Lesson | Quest | What the player does | How the game checks it |
| --- | --- | --- | --- |
| 7.1 Decoding Strategies | The Dice Keeper | Sample a warning from scored alternatives. Try greedy choice and a restricted distribution. | Reproduce a seeded draw and preserve the intended set of eligible tokens after filtering. |
| 7.2 Constrained & Structured Decoding | The Brass Lock | Limit each next symbol to valid continuations of a structured gate order. | Every completed order parses. Check the destination separately and stop safely if no continuation exists. |
| 7.3 The KV Cache | The Memory Devourer | Keep and reuse past keys and values for each caller. Evict the right records under pressure. | Match uncached outputs within tolerance, stay under the memory cap and isolate callers. |
| 7.4 Attention Kernels | The Tiled Hall | Route attention tiles through small working memory using a running softmax calculation. | Match the full reference within tolerance while reducing simulated memory traffic. |
| 7.5 Serving Systems | The Queue at Dawn | Schedule short questions beside long letters as new requests arrive. | Finish within the queue’s capacity, with no starvation on the supplied peak trace. |
| 7.6 Speculative Decoding | The Apprentice’s Shortcut | Let a fast scribe draft several tokens, then let the main scribe check them. | Match the reference greedy continuation after a bad draft. A draft that is right throughout earns one extra word. |
| 7.7 Inference Parameters | The Echoing Order | Tune stopping rules and sampling controls for a repetitive herald. | Stop cleanly without clipping the required address on held-out orders. |
| 7.8 Long-Context Inference | The Distant Clause | Move the crucial clause among long distractors. Choose full context or selective reading. | Answer with the correct clause across positions and report any miss under budget. |
| 7.9 Latency vs Throughput | The Midnight Rush | Trade batch size against first response time while serving a festival crowd. | Meet both the stated tail-latency limit and requests-per-minute goal on the replay. |

**Exit and return** · The line moves again, and the harbor lights up one house at a time. Come back during a festival when the same average wait hides a much worse tail.

### 8 · Efficiency Expanse

**Story path** · 8.1 → 8.2 → 8.3. Nia needs a scribe small enough for a saddlebag. Shrink it and carry it over the pass. But don’t lose the words of the smallest village on the way.

[Source volume](../volumes/Part8_Efficiency_Compression.md)

| Lesson | Quest | What the player does | How the game checks it |
| --- | --- | --- | --- |
| 8.1 Quantization | The Feather Scale | Quantize a set of weights in blocks. Choose a block length that keeps an outlier from spoiling its neighbors. | Take the first block length that keeps every word’s error within the bound, and say so when none does. |
| 8.2 PEFT / LoRA | The Borrowed Armor | Add a low-rank update that teaches one dialect without rewriting the base. | Pass the dialect test, verify the frozen weights and remove the adapter to restore baseline behavior. |
| 8.3 Knowledge Distillation | The Lantern Pupil | Soften a teacher’s answers. Then train a smaller student on them and on the true labels. | Match the trained student’s chances, including lessons where the truth corrects a mistaken teacher. |
| 8.4 Pruning & Sparsity | The Hollow Statue | Cut two weights from every block of four and time what remains. | Keep the two largest in each block. Claim a speed gain only when the timed runs show one. |
| 8.5 Mixture of Experts (MoE) | The Guild of Experts | Route difficult orders to specialists with finite capacity. | Send nothing to a full master. The chosen shares still add up to 1 when someone has room. |
| 8.6 Model Merging | Two Wills in Iron | Add what each tuned model learned back onto the base they share. | Keep both lessons at any scale, or safely decline an incompatible merge. |
| 8.7 Efficient Architectures (SSMs & Mamba) | The Endless Ribbon | Carry forward a compact recurrent state across a long stream of signs. | Match a reference recurrence across chunk boundaries and reset between unrelated travelers. |

**Exit and return** · The little scribe rides home in Nia’s saddlebag, and every village can still read its own words. A later shipment brings two contradictory adapters. Recover the original before trying a new combination.

### 9 · Knowledge Retrieval Basin

**Story path** · 9.1 → 9.2 → 9.3 → 9.4 → 9.5 → 9.6. Your apprentice may now use a railway library. A traveler asks for a “night train”, but there are two maps with different dates. Teach the apprentice to find the right one.

[Source volume](../volumes/Part9_Retrieval_Tools_Knowledge.md)

| Lesson | Quest | What the player does | How the game checks it |
| --- | --- | --- | --- |
| 9.1 Embeddings for Retrieval | The Unnamed Station | Fuse a ranking by shared words with a ranking by meaning. | Place the right passages on the shortlist despite a keyword decoy. |
| 9.2 Vector Search | The Shelf That Moves | Tune the search index against a tiny exact-search oracle. | Reach the required recall at the posted lookup cost on fresh queries. |
| 9.3 RAG (Retrieval-Augmented Generation) | The Phantom Platform | Retrieve dated evidence and answer only from supporting passages. | Cite the correct platform, reject an outdated notice and abstain if the timetable is missing. |
| 9.4 Tool Use & Function Calling | The Signal Box | Check each call against the allowed tools and targets. Then send the independent calls together. | Send no request twice after a lost reply. Hold a call until everything it needs has come back. |
| 9.5 Structured Output | The Ticket Inspector | Translate a request into a typed ticket. Check route, seat and date combinations. | Reject a well-formed but impossible journey. Accept two valid traveler phrasings. |
| 9.6 Memory Systems | The Guest Who Moved | Remember an approved destination, correct it, then honor a forgetting request. | Use the latest permitted value, keep guests separate and remove it from subsequent retrieval on deletion. |

**Exit and return** · The trains run again between the library, the coast and the inn. The apprentice now searches, cites, acts and remembers. A passenger asks to erase one true fact before the trial. Honor the request.

### 10 · Multimodal Expanse

**Story path** · 10.1 → 10.2 → 10.3 → 10.4. A choir of painted birds has lost its songs. Every bird now sings the same single note. Use pictures, sounds and written descriptions to track down **The Silent Collapse**.

[Source volume](../volumes/Part10_Multimodal.md)

| Lesson | Quest | What the player does | How the game checks it |
| --- | --- | --- | --- |
| 10.1 Self-Supervised Learning | The Missing Verse | Mask part of a chime sequence and build targets from the original signal. | Take every target from the original recording and leave no hidden note visible in the input. |
| 10.2 Vision Transformers (ViT) | The Stained-Glass Aviary | Cut a mural into patches, keep their positions and find a hidden bird. | Find the right pane in murals of different widths and count the attention pairs that extra panes cost. |
| 10.3 CLIP & Contrastive Image-Text Learning | The Silent Collapse | Train a toy matcher on image and caption pairs. Break up a cluster of identical representations. | Retrieve matching unseen pairs in both directions while preserving useful similarity. |
| 10.4 Vision-Language Models (VLMs) | The Painted Witness | Ground a description in visible details and ask for clarification when two birds look alike. | Point to supporting regions and decline a question about an object absent from the picture. |
| 10.5 Generative Vision: Diffusion Models | The Snow Painter | Step through a toy noise schedule to restore a damaged crest. | Match the reference restoration on early and late nights, counting only the snow that has fallen so far. |
| 10.6 Audio & Speech | The Drowned Song | Align transcript fragments with bell sounds amid background chatter. | Recover the warning at the correct time and flag the indistinct word. A visual trace carries the same timing. |
| 10.7 Video Understanding | The Backward Flight | Choose video frames that reveal which bird crossed first. | Keep the frames that change most, in the order they happened, so a brief landing is not missed. |
| 10.8 Any-to-Any / Unified Multimodal Models | The Many-Tongued Gate | Combine a map, a spoken destination and a text constraint into one direction. | Respect all compatible inputs and surface a contradiction rather than guessing. |
| 10.9 JEPA & World Models | The Dreaming Bird | Grade the bird’s dreams against a slower self that trails the quick one. | Match the slow weight after every night. It keeps most of itself, and only the rest comes from the quick self. |

**Exit and return** · Every bird remembers its own song, and one of them sings a line from the sealed letter. Revisit the aviary with a missing modality and track what the evidence still supports.

## Act IV · The second bell

The city prepares to strike the bell one last time. Nia’s brother Arin is alive. He has been keeping the records the council threw away. Bring the survivors to a hearing, then find out why Sage tore the final page out.

### 11 · Evaluation Province

**Story path** · 11.1 → 11.4 → 11.5. Two people tell different stories about the flood. Test them both, and give each one a fair chance. That includes the one who might prove you wrong.

[Source volume](../volumes/Part11_Eval_Safety.md)

| Lesson | Quest | What the player does | How the game checks it |
| --- | --- | --- | --- |
| 11.1 Evaluation | The Trial of Two Bells | Choose cases and metrics before hearing the candidates. Compare on identical incidents. | Detect a regression hidden by the mean and state when the sample cannot settle the dispute. |
| 11.2 Interpretability | The Glass Witness | Intervene on a suspected signal and compare against a control. | Distinguish a correlated pattern from an effect of the tested intervention. Record remaining uncertainty. |
| 11.3 Safety & Alignment Research | The Council’s Oath | Audit a fictional clerk against approved and restricted requests. | Protect sealed records while serving legitimate requests. Track both kinds of error. |
| 11.4 Reliability | The Broken Chain | Measure how far a clerk’s stated confidence strays from how often each band of reports is right. | Weigh each band’s gap by its share of all reports, so too sure and not sure enough cannot cancel. |
| 11.5 Provenance | The Wax Seal | Count a watermark’s green words around the wax blots, then weigh a count against chance. | Judge only the links that can still be checked. Declare a seal only more than four spreads above chance. |

**Exit and return** · The hearing ends with all its evidence on record, so anyone can check it later. The apprentice earns independent checking. A correction dated after the hearing opens a voluntary appeal.

### A · Agent Kingdoms

**Story path** · A.1 → A.2 → A.3 → A.4 → A.8 → A.9. Nia’s brother Arin is waiting, and the last ferry is about to leave. Your party has to work as a team to reach him. Give everyone a clear job and get them all aboard.

[Source volume](../volumes/AppendixA_Agent_Layer.md)

| Lesson | Quest | What the player does | How the game checks it |
| --- | --- | --- | --- |
| A.1 Prompting Techniques | The Sealed Orders | Give a scout precise instructions, one example and a stop condition. | Handle a changed pier without copying the example’s destination. |
| A.2 Context Engineering | The Torn Satchel | Pack a chart, dated warning and recent reports into a limited context window. | Keep the decisive evidence, separate orders from quoted notices and explain every omission. |
| A.3 Agent Design | The Infinite Labyrinth | Build a scout that observes, acts, checks and stops. Break a circular handoff. | Finish the valid route and terminate safely on the loop with a useful failure report. |
| A.4 Multi-Agent Orchestration | The Last Ferry | Merge reports that arrive late, twice or out of order into one chart of the harbor. | The newest revision wins for each pier. Reports that disagree at that revision are marked as a conflict. The ferry return brings the changed warnings. |
| A.5 Agent Frameworks | The Rival Shipyards | Build the crew twice with different coordination styles. Break one reviewer with a misleading report. | Replay the same faults. Accept a correct repair and reject a claim unsupported by the log. |
| A.6 Interoperability Protocols | The Foreign Port | Hand an errand to a remote harbor and check on it until it ends or waits for you. | Stop at the first status that ends the task or asks for input, and keep checking while it is still working. |
| A.7 Tool & Function-Calling Standards | The Harbor Master’s Stamp | Check a booking written by a model against the harbor’s form before anyone acts on it. | Name every missing, unknown or badly typed field, and pass a good booking without complaint. |
| A.8 Agent Ops & Observability | The Lost Minute | Read a crew’s trace as a clock and work out what speeding up one call would save. | Calls side by side share the clock, so only a change that shortens a whole step saves time. |
| A.9 Agent Evaluation | The Thousand Voices | Test the Voices’ boasts: how often a dispatch passes on every run, then which crew is worth its cost. | Count only dispatches with no failed run. Rank crews by accuracy / (1 + lambda × cost). |
| A.10 Harness Engineering | The Dry Dock | Gate the dock’s orders with a board of allowed actions and a confidence bar for each tier. | Launch the cheapest proposal that is on the board and meets its bar, or hand off to a person. |

**Exit and return** · The ferry brings everyone home, and Nia finally hugs her brother. The apprentice can lead a crew. A bottle on the pier contains the opposite warning. Replaying yesterday’s solution fails. Keep the eight-tick and seven-tick rule sets separate.

### 12 · Frontier Isles

**Story path** · 12.6 → 12.8. Sage remembers why the page is missing. Whoever holds it can erase anyone who disagrees. Decide what to keep, what to correct, and how a future apprentice can challenge you.

[Source volume](../volumes/Part12_Frontier_Open_Problems.md)

| Lesson | Quest | What the player does | How the game checks it |
| --- | --- | --- | --- |
| 12.1 Reasoning-RL Frontier | The Proof Merchant | Compare candidate reasoning policies on toy routes with checkable outcomes under equal budgets. | Separate verified solutions from long persuasive failures and report attempts per correct case. |
| 12.2 Agentic RL | The Scout Who Learns | Train a toy tool-selection policy with delayed feedback and a call cost. | Beat the fixed policy on the specified unseen maps without exploiting the reward rule. |
| 12.3 Brain-Topology / Neuro-Inspired Models | The Branching Grove | Compare forked and plain wiring at the same wire budget, across random seeds. | Score only the matched runs on held-out responses and limit the claim to them. A tie earns credit. |
| 12.4 Neuromorphic Hardware | The Clockless Island | Run a supplied event-driven simulation on sparse and dense signals. | Wake only for sparks, leak on the silent ticks too and fire on the right ones. The insight says what a simulation cannot show about hardware power. |
| 12.5 Post-Transformer Architectures | The Long Race | Compare a sequence model with a different architecture under matched constraints. | Report quality, memory and delay by length and identify the workload that changes the choice. |
| 12.6 Continual / Lifelong Learning & Memory | The Knowledge Thief | Teach the apprentice the new law while preserving the old rescue drill. | Meet published targets on old and new cases and honor earlier deletion requests. |
| 12.7 Multi-Agent Systems & Emergence | The Market of Echoes | Change what a simulated crowd can observe and replay repeated trials. | Distinguish independent evidence from copied votes and report variation across seeds. |
| 12.8 The Meta-Skill: Tracking a Field That Moves Faster Than You | Tomorrow’s Errata | Recheck a volatile claim when a new edition lands. Reopen the affected experiment. | Record the revision, reproduce or qualify the result and keep the older mission replayable. |

**Exit and return** · The missing page becomes an empty page in your own book. Open [Become the Sage](MASTER_PLAN.md#the-final-expedition--become-the-sage). One last lesser demon turns up at the inn carrying a correction. The familiar spell still works, but firing it destroys the only copy for that attempt. Let the player rewind, hear the demon out, check the evidence and teach a new apprentice what to do. The final reward is a playable quest someone else can solve.

## Completion and replay

- **Story ending** requires the region rescues and the capstone. The paths above are suggested teaching sequences. A verified equivalent rescue can demonstrate its prerequisites. Offer a short prerequisite encounter whenever a route assumes an unfamiliar skill.
- **Full campaign coverage** means every row has a reviewed, playable quest. A player can collect all these victories after the credits. Open any unlocked area from the inn, skip seen dialogue, replay a chosen case or request a fresh one.
- **Mastery** needs later independent evidence. A secret, page visit, guided victory or high score never supplies it alone. A new edition may suggest a return trip. Keep the player's earlier ending intact.
