# Shia Ithna Ashari Revert Prayer & Arabic Learning App

*Master Product Specification, Architectural Recommendations & Verbatim Creator Archive (v3)*

> **Instructions for Google Antigravity (AI Coding Assistant):** Do not implement Phase 2 or Phase 3 items until explicitly instructed by the creator. Keep this document archived in the workspace (e.g., as `FUTURE_ROADMAP.md`) so every feature idea, architectural recommendation, and verbatim creator specification is preserved to the millimeter for upcoming milestones.

---

## Section 1: Phased Implementation Roadmap

### PHASE 1 — ACTIVE BUILD

**Core 7-Level Revert Prayer Journey & Phoneme Pronunciation Lab**

- **Sequential 7-Level Prayer Unlock:** Takbiratul Ihram, Surah Al-Fatiha, Surah Al-Tawhid, Ruku, Sujood, Tashahhud, and Taslim, supporting both *Simple Mode* (essential wajib acts) and *Full Mode* (complete prayer with mustahab acts).
- **Upgraded Phoneme-Level Pronunciation Lab:** 16 kHz mono WAV2VEC2 CTC raw Arabic letter recognition (`onnx-community/wav2vec2-base-arabic-without-reused-en-token-ids-v1-ONNX`) inside a Web Worker with silence-trimmed MFCC + Dynamic Time Warping (DTW) fallback, detecting exact consonant swaps (ح/هـ, ع/أ, ق/ك, ص/س, ض/د, ط/ت, ظ/ذ) and Sun-Letter (ال) assimilation, paired with an 80% pass bar and custom `_expl` teacher voice tips.
- **Streamlined 4-Step Learning Loop:** (1) Listen 3x & Shadow Pronunciation Lab, (2) Combined Visual + Meaning Flashcards & Tap-to-Match, (3) 1-2-1+2 Chunked Memorization, and (4) Live Posture Boss Level.

---

### PHASE 2 — NEXT MILESTONE

**Pre-Journey Overview, 3D Spiritual Immersion & Shia Fiqh Scenario Lab**

- **Pre-Journey Full Prayer Overview:** A 90-second interactive walkthrough (animated motion graphic video + optional moving-graphics article view) introducing what prayer is and demonstrating the full prayer from Takbir to Taslim before a new revert dives into Level 1.
- **Spiritual Meanings & 3D Immersive Sequences:** Toggle between *Simple Practical View* and *3D Spiritual Immersion* covering the meaning of every posture—specifically first-person Sajdah descending into the grave (first death), rising to sit in Barzakh questioned by Munkar & Nakir, second prostration (second death), and rising to Resurrection and the Day of Judgment—plus Tasbihat Sayyida Fatima (sa) and Surah tafsir treasure chests.
- **Complete Shia Fiqh Curriculum & Visual Scenario Testing Area:** Interactive lessons followed by illustrated scenario challenges covering *Najasah*, *Taharah* & purifiers (water, sun, earth, etc.), *Wudu* (including *Jabirah* casts and certainty vs. doubt), and *Shakkiyat* (doubts in 2-unit Fajr and 4-unit prayers).

---

### PHASE 3 — EXPANSION

**Animated Prayer-Mat Companion, Name-Based Scheduler & Arabic Alphabet Course**

- **Animated 3D Prayer-Mat Mascot & Companion Agent:** Expressive Sajjadah character that moves across the screen, guides users, opens resource treasure chests, offers warm judgment-free support, and runs root-cause prayer habit diagnostics.
- **"Meeting with Allah" Name-Based Scheduler:** Scheduling each daily prayer as a personal appointment with a specific Name of Allah SWT (e.g., *Al-Rahman* for repentance at Fajr, *Al-Qadir* for strength/needs) inspired by Sayyid Muhammad Baqir Qazwini's lecture *"Five Things to Do When You're Struggling with Prayer"*.
- **Curated Shia Scholarly & Audio Library:** Structured podcasts, audiobooks, videos, and motivations sourced from Al-Islam.org, Sheikh Habib al-Kadhimi, Sheikh Panahian (free YouTube audiobook on prayer), Ayatollah Misbah Yazdi (*Ascension to Infinity*), and Sheikh Mohammad Shomali.
- **Step-by-Step Arabic Alphabet Course:** 5–7 minute screen-recorded teacher video lessons per letter, interactive letter tracing, and alphabet mini-games.

---

## Section 2: Architectural, Creative & UX Recommendations Archive

### Part A: Recommended 3D & Game AI Tool Stack for React

- **Animated 3D Mascot & Treasure Chests (Meshy AI & Tripo AI):** Generate textured, auto-rigged 3D `.glb` models with built-in animations (hopping, waving, treasure chest opening) from text prompts or 2D sketches on free tiers and load them directly into React.
- **Interactive Web 3D Scenes (Spline & Google Three-Live):** Design interactive 3D scenes visually in Spline or generate animated Three.js scenes via Google's open-source Three-Live framework for web and mobile PWA compatibility without heavy app downloads.
- **Playable Fiqh Mini-Game Prototyping (Rosebud AI):** Rapidly prototype interactive scenario mini-games in Three.js and adapt the resulting web components into React.

### Part B: Creative & UX Upgrades (Preserved Verbatim)

1. **Interactive 3D Without Heavy Downloads (Three.js / React Three Fiber):** Since your app already runs on React, you can build the 3D Prayer Mat Mascot, opening Treasure Chests, and the First-Person Sajdah / Barzakh / Rising camera transitions using lightweight Three.js scenes right inside the browser—no App Store 3D game engine required.
2. **Interactive "Work / Campus Prayer Simulator" for Reverts:** For reverts scared of praying at school or work (like on campus at UM-Dearborn or in an office), build a short interactive scenario inside the Companion: *"Where are you right now? (Empty conference room / Quiet corner / Car / Dorm)"* -> the Prayer Mat mascot walks them through how to find Qiblah discreetly, use a pocket Turbah or paper/leaf, and combine Dhuhr & Asr smoothly without anxiety.
3. **"State of Heart" Check-In Before Each Prayer:** Before the daily adhan reminder fires, ask one 3-second tap: *"How is your heart feeling today? (Anxious / Guilty / Grateful / Exhausted / Distracted)"* -> the app automatically pairs their upcoming prayer with the matching Name of Allah, a 30-second audio boost from your scholarly library, and a 1-line focus intention (Niyyah) to hold onto during Takbiratul Ihram.
4. **Custom Illustrated Storyboards via Your Google AI Pro Student Plan:** Use Gemini's image generation to create cohesive, warm illustrated scenes for Tasbihat Sayyida Fatima (sa), Surah Al-Fatiha, and each Wudu & Salat posture, and turn them into interactive tap-to-reveal cards before you ever need full 3D animations.

### Part C: Science-Backed 4-Step Learning Loop & Transliteration Design

- **Eliminate Cognitive Redundancy:** Merge standalone Flashcards, English Match, and Visual Match into a single unified association round (Transliteration + Audio + Visual Scene on the front; English Meaning + 1-sentence Spiritual Reflection on the back; followed by a rapid Tap-to-Match check) before unlocking 1-2-1+2 chunked memorization.
- **Visual Transliteration Cues:** Instead of overwhelming non-Arabic readers with abstract grammar terms on Day 1, fade out silent assimilated Sun-Letter `L`s in light gray (e.g., `Ar-Raḥmān`) and display curved tie-bars (`‿`) showing where words blend together.

---

## Section 3: Verbatim Creator Specifications (Preserved Word-for-Word)

### 3.1 — Revert Vision, 5-Game Loop, Arabic Course, Name Scheduler & Prayer Companion

> The thing is, though, that I'm honestly a little scared that it's not good enough or that I've missed something.
> I mainly made this app for reverts. That's the main audience because there are a lot of revert brothers and sisters that revert but they don't have any actual resource that really walks them step by step into:
> - learning prayer
> - learning why we pray
> - learning the different rulings behind prayer
> - learning even just the spiritual meanings of the different prayer movements
> - helping them slowly integrate prayer, becoming a daily habit in their life
> - making them feel comfortable with it
> - really teaching them how much of a blessing it is in everything
> - just making it truly be like: know the meaning and blessing of, and how to pray correctly
> I'm still in thethe building phases of this, but that was my goal. Of course I also want this app to be able to help anyone, no matter what part of their journey they're on:
> - They know Arabic and they know how to pray but they don't know the deeper spiritual meanings. They're struggling to keep up with their prayers. There'll be help for that.
> - Someone that knows the movements but they don't know the actual phrases that you say in prayer.
> - Someone that knows nothing at all and they just converted.
> - Someone that knows how to pray: they've memorized the Arabic, they know the postures, but they don't know the meaning of what they were saying. They learn the actual meaning and the tafsir behind what they're saying.
> No matter what level you're on, what step you're on, or what relationship you have with prayer, this app is something that can help you. Later updates will also include actually learning Arabic step by step. My goal is to make this very interactive, very motivating, and very easy. That's why I wanted to make it like a game interface and include the best ways so it's not a chore for them and they actually enjoy the learning process.
> I need help with brainstorming on how to do that. For the Arabic I was thinking of screen recording myself doing these little lessons, 5 to 7 minutes for each letter. There'd be the tracing that they can do and different games that they can do that would help them. Anyway that's for later updates.
> For now I'm just helping with how it works. When you log in there'll be this interface with 5 little games that you can go through. The first one is this pronunciation lab where you press it. For example the first level that's unlocked has 5 or 6 different sections in prayer:
> - the opening takbir
> - reading Surat Al-Fatiha
> - reading Surat Al-Tawhid
> - the ruku
> - the prostrations
> - taslim
> - tashahud
> Each one is either joined or broken up into its own level and it's unlocked step by step. The first thing that users will see is the unlocked opening takbir. Once you click on any of those, depending on which level you're on, you're going to get 5 different game options. And you have to master all of them to be able to unlock the next level. The first one is the pronunciation lab, where you press it. I would have already recorded how to pronounce this correctly. They have to listen to the recording three times in order to now unlock the ability for them to record this phrase and they have to record it twice. Or I can make it three times. I don't know, what do you say?
> No I think once. I currently have it once because once they record it, I have this AI pronunciation feedback that automatically gives them feedback and a score on their pronunciation and what they got wrong. But I severely need help fixing the system. I don't know if you have any advice on a test I can do or a prompt I can give Antigravity to let you know how the system currently works (so you can give me advice on how to make it much, much better).
> We need to fix the AI feedback system. With the score and the feedback, the general feedback (what you pronounce wrong and stuff like that), there are also rules about the sun and moon letters. There are also linked videos that will show up depending on what ruling they got wrong. There is also a voice of the teacher (me) that I recorded, helping explain some of the common pronunciation mistakes, such as the joining of the words, skipping the lam, and the difference between sun and moon letters.
> The thing is, though, at this point they wouldn't know Arabic so I don't know if this would be confusing. I just wanted to help them. I just wanted to help them be able, at this point, even without needing to learn Arabic, to recognize patterns, like the sun and moon letters in the translation themselves. We can basically teach that or just in the actual words. I don't know Arabic words. I don't know how we could do that. That was the idea.
> Also getting them to recognize the patterns of when to connect to the next word and when to not. That would help them I think. That's the pronunciation lab. They listen three times to the recording. They're able to also, for example, for sections that are longer, like in Surah Al-Fatiha, each verse is by itself in pronunciation. You can also break down the verse into two to three words depending on which words are connected and pronounced together. You can also do this separately.
> That's the pronunciation lab. You listen to the pronunciation of the teacher three times. You then record it, then you get AI feedback on it and you have to get a specific score before you can move on to the next verse or phrase.
> I really have to fix the feedback system again. Please give me a test or prompt that I could do, or something I could ask AI so that you could know what the current status of it is, what it does, how it works, and how the code of it is, so that we could fix it please. And then there are the flashcards and how the flashcards work. The goal of it was to be able to, since they don't know Arabic yet: one side of the flashcard would have the Arabic and the transliteration and the other side would have the English. Now I'm trying to get them to correlate this transliteration with the English translation so that they can make that link but we have to fix the flashcards to make them onto whatever.
> I feel like there's a redundancy. Help me point out what's redundant please.
> The third thing is making a visual link. Now the third game is making that visual link. I think, was it the matching game? No I think I forgot honestly.
> For the flashcards I think after you go through all the flashcards, you do a matching game between the translation and an English translation or I think that's for the visual link. Anyway I forgot.
> For one of those, for the visual link, I'm trying to create an image, a visual that represents the meaning of that phrase or the verse, so that it can help them remember the actual meaning. Because they don't know the Arabic, that would be helping. First to know this, they would need to know the transliteration and what that transliteration means in English. Or they can now make a link between this transliteration and this visual, which would also help them remember the meaning even if they didn't know the English.
> I still have to make the actual visuals though and I do have the Google AI Pro Student Plan for 1 year so I have access to a lot of different resources. Please take that into account so that we can take advantage of and maximize whatever we can use to make this the best I have seen.
> Some interfaces where you can make a visual that can literally walk on the screen would be really cool. I think that would help them be able to visualize it. I don't know, be creative.
> Anyway, making that visual link is the third game and you would have to, I think, after you go through the flashcards. I think the flashcards: one side is the translation, another side is the visual, and you would have to match them at the end to finish that step. I think the matching is actually by itself. I think I should link them though, to test whether they actually know the flashcards.
> Anyway the fifth one is the 1-3, was it? I forgot what the method is called. I think it is the 1-3-2-1 memorization method but it's kind of like the pronunciation guide. I didn't know if this was redundant or not. Honestly I just didn't know what the best way would be to help them learn it: learn prayer, learn the phrases, how to pronounce, and everything. And then of course, it has an ad for each one, like a game system, but I feel like these aren't enough and they're not game-like enough I guess. I don't know what would help them.
> Of course I'm going to later be adding. There's currently a will-do guide but I want to make it more intuitive, make it actual movements, maybe moving images of each step and how to do it. I also want to later on add more guides, for example, the spiritual meanings of each of the prayer movements, and those will have their own games for learning them.
> I don't know if we can make them into:
> - a video explanation of them, an animated motion graphic video
> - just an article-style explanation
> - a flashcard-style explanation
> That way the user can customize whatever helps them learn the best. They can also be multiple-choice games to test them on the meanings, matching different stuff.
> Anyway I also want to later create this system to help them and motivate them toward prayer. This is basically a scheduling system where you schedule a meeting with God. That represents your prayer times. Every time you schedule it, it is with one of the different names of Allah Subhanahu Wa Taala, depending on what you currently need that day. For example:
> - For my Fajr prayer my meeting is going to be scheduled with the All Merciful if I did a sin and I'm repenting for it.
> - My meeting for Duha is going to be with All Powerful if I really need a need granted.
> The scheduling system, I guess, follows Sayyid Muhammad Baqir Zeinab's lecture on what to do when you're struggling with prayer. I think it was that lecture, "Five Things to Do When You're Struggling with Prayer," and I think I like that idea.
> I also just want to have these little reminders and stuff, maybe reminders to listen to stuff like that when you need that boost to motivate you to pray. I can find those resources. I also want to make a prayer companion, like an agent kind of.
> 1. There'll be this very warm fuzzy agent that you can talk to anytime you have a question, anytime you're just struggling with prayer:
> - Not having the motivation
> - Feeling afraid of other people, especially for a revert: other people seeing you at work while you're praying, thinking things about you
> - For example, just not being able to concentrate during prayer
> The prayer companions will always be there for you and stuff. That's basically the current state of the thing.
> Currently I just don't like the five different thingies because I feel like they're redundant. I don't feel like they help. I don't know what else to put though. What do you recommend to actually include in this app according to science and research? What would be the best way to help someone learn prayer when they don't know Arabic, to help them remember? What do you think of everything?

### 3.2 — Pre-Journey Overview, 3D Grave/Barzakh/Judgment Day Immersion, Animated Mat Mascot, Treasure Chests, Root-Cause Habit Diagnostic & Scholarly Library

> You see, the things that I told you I want to include, any syllables in the future, I want to make them into a very detailed PDF or something. I will give it to Antigravity so that he can save it in our implementation plan for later. Later we're going to forget about them so that we can still remember them to the millimeter.
> I just thought of something: if it's a new user that's a new reaver, just learning how to play, before they even start, those steps of diving into the phrases. Just this overview of prayer, going step by, either a motion graphic video. I can give you an example if you need, like a video, or it's going through the movements step by step and very simple: just what prayer is. Prayer is a very brief introduction to prayer and then how to do it, simply going through different steps and then the sayings of what you say, what they mean.
> I don't know if I should, from the beginning, mention the spiritual meanings there but anyway. Or it could be, instead of a video, they would have the option of just doing it in this. I would do these moving graphics of each one and it'd be more of an article. I don't know, anyway we'll see.
> Basically just something to introduce the prayer, the full prayer, everything together, so they can actually see how everything looks before they actually dive into learning step by step. You know what I mean? A guide, I guess, to introduce prayer, how you do it stuff like that and then i was thinking, for the spiritual meanings later on, of doing this video, of course, as an animated one, with motion graphics, or doing both. That is just because visuals always help: going through each movement and, for example, having a visual of the actual scene of what that would look like.
> For example in sujud, the first prostration represents us actually going into our grave. It represents our first death. It could be that as you're going down, it would be a top-down view as if you're the one that's praying. As you're going to the sajda, as your head hits the sajda, it opens up the view of the grave and you would be in the grave.
> Once you get up, something also represents how we were made from clay so do not be arrogant. Just like we were made from the earth, we're going to go back to the earth. Also when you get up, that represents the waiting room, I guess. It's the world of Barzakh, where the two angels, Nakid and Naki, are going to question us.
> As we get up the visual would be of me opening my eyes, Nakid and Naki questioning me, and them asking me the questions. As I go back down, that would be my second death, where everyone, the people that were alive, the people that were in Alam and Barzakh, dies the second death.
> As you get back up, from the second prostration, the resurrection, the day of judgment, the shahadah, and the taslim, it would be the day of judgment around you. Do you get what I mean? Just like a 3D immersive experience. It truly helps immerse you and teach you all the meanings. And ofc add about the stry behind tasbihat sayeda fatima, what each phrase means, the fadl of it, the tafsir of srta al fatiha and surat al tawheed, etc and i wanto make this pp unique and have lots f 3D elemnst/nimations if that makee sense of like the prayer icons actually moving, the prayer companion being maybe a prayer mat that moves around the screen can interact with, guide you through the app, etc. Like when going to theI dont know if u get what i mean, like for example when going to the maybe narrations about the beenfits of prayers or one of these advcie gudies from tehse amsing schoalrs like having it like a treasure chest and then the treasure chest opnes and you get the resoucr or something, like in a true game. There are a lot of actual game ai genrators that recently came out( review superhuman.ai newsletter,vaibhav sisinty, TLDR Ai, etc maybe we can use them to help) but like do u get what i mena, like add more game elemenst i guess to make it moe fun to learn and not feel like a chore.
> Also for the companion later on, it'll ask a lot of different things but of course there has to be a system of tracking the prayers. For example, for someone that already knows how to pray, if they don't pray all their prayers, it could be asking: Which prayer specifically do you struggle with? Is it all of them? Is it specifically the Fajr prayer?
> Going deeper into "Okay why?" they have to do some self-analysis, self-awareness: Why do you struggle? Is it because you're too tired or you're sleeping too late? Practically are you sleeping too late? In the morning when it's Fajr time, you're too tired to get up. Is it that you don't know the benefits of getting up for Fajr prayer? Is it that you believe, "Oh it's okay, Allah is the most merciful, He'll forgive me, it's just one prayer"? Is it that, "Oh it's too comfy in the morning and it's too cozy in that little bed"?
> If it's Dhuhr prayer or Asr prayer, is it because of work, you don't want others to see you, or you haven't had time? So basically just an actual practical analysis of why(whats the root of the problem) so we can then creat a plan to practically step by tse overome it bc i truly want this to be an app that is practical and truly helps transfomr our relationw ith ALlah SWTthrough prayer so i want it to be very practical. And im going to include a bunch of info from books, lecture series(like ill scaveg all teh resours of all books on al-islam.org for example, well know lectures series about prayer includeing ones froma rabic speaker sucha s sheikh habib al kadhimi , sheikh panahein and his free audiobook abt prayer on youtube, sheikh misbah yazdi's ascension to infinity bok, sheikh mohammad shomalis lecture, etc and others so wetruly havethis trasure chest of informatin) etc to make guides, podcasts, videos, motivations, etc later on so also take that into account. But basically, word for word preserve what i said here and ll the features i mentioned to you before such as the scheduling feature with Alllah's names for every prayer, the prayer companion, etc and either export to pdf bc theure a lott of detail so i can then send that to antigravity and save all these later features i want to implement for later in out implemntatin plan or anywhere just so i dont forget these ideas. But please preserve my ideas word for word dont alter anything. And ofc we can get into advice and recommendations and how to actually implement all these when we get to them steo by step inshallah

### 3.3 — Shia Fiqh Laws (Najasah, Taharah, Wudu, Jabirah Casts, Shakkiyat Doubts) & Visual Scenario Testing Area

> I also want to layer on include like the actual fiqh laws they should know regarding all najasah and Taharah aspects( like everything, I already have all the content ) and everything regarding wudu as well and the laws regarding for ex doubts( whether Abt prayer, wudu,anything relevant) and I want to include like a testing area where different scenarios will be created for them and they test themselves what's the ruling in this case with visuals and stuff. Plz save that in our odd for later as well. A simple example could be that the scenario is oh I need to it's prayer time and I did it before but I'm certain I did before but I'm not certain that ever since that time till now that if I broke it what is the ruling the situation and then there would be of course like a visual along with that hardest scenario would be like for example I'm in my second unit in federal prisoner and I doubt if I'm on my first or second unit what do I do in this scenario or for example if I'm in a four-unit prayer and I'm in my third unit and I don't between let's say I don't know if it's my third fourth or fifth unit let's say, what do I do? Or let's say I have blood on my shirt how do I purify this and what purifiers can I use for it what are the different ways to purify etc etc just like a lot of different scenarios that would answer like for example if I have a cast how can I do it with all these things that everyone should know and they would first learn it and then test themselves in these scenarios examples but still done in a fun way. Please include these ideas and also the possibility of needed of using like other like a eyes that are just for creating like games like three play games like I found a lot of those recently can you please look online and see some examples or do you need me to actually go and see.


### 3.4 — Screen-Recorded & Motion-Graphic Video Explanations with Letter Circling (After Wrong Answers)

> instead of having an audio explanation After the student gets it wrong. , I'll either have a screen recording or this short motion graphic video The I will do a voice over over that I will upload so that the explanation can actually circle the letters and stuff like that While I'm explaining it, for example, if I'm talking about joining two letters when there's a hamzat wasl, or to recognize the shadda, or to recognize the sun and moon letters, I can actually circle them when I'm talking to them so students know what I'm referring to and they don't feel like they're lost.

---

## Section 4: Complete AI Production Toolkit, Animation Architecture & Workflow Archive (Preserved for Phase 1 Polish, Phase 2 & Phase 3)

### 4.1 Antigravity Superpowers, Commands & Engineering Playbooks (Vaibhav Sisinty + Logan Kilpatrick + Spec-Driven Dev + REA)
- **Quota-Safe Command Guide on Gemini 4 Hydrogen (5-Hour Student Plan):**
  - Default to **single-agent mode** for Phase 1 to protect the 5-hour quota; use **Knowledge Work** layout (Settings -> General) for non-coder view, **Voice Mode**, and **Remote Control** (`anti-gravity.google.com`) when helpful.
  - `/learn`: Save any repeated correction or style as a permanent reusable skill.
  - `/compact`: Compress long chats without losing decisions or touching files.
  - `/btw`: Ask side questions (or fork a side thread) while a long build runs.
  - `/grill-me`: Have Antigravity interview you one question at a time to produce locked `GEMINI.md` + `SPEC.md` files before coding big features.
  - `/browser`: Main agent opens `localhost:5173`, clicks buttons, and catches UI/console bugs like a real user. (*Gotcha:* Swarm helper workers cannot open `/browser`—only the main agent can.)
  - `/swarm` & `/run-workflow`: Save for big Phase 2/3 builds (always use `workspace: "share"` + separate worker folders + retire the swarm and back up `./Backup/r01/` before surgical polish in one chat).
  - `/goal`: Loops with **no iteration cap** until every deliverable passes—keep strictly scoped to one small task on the student quota.
- **Antigravity 4X Quota Habits (AI with Surya):** Preserve Gemini's prompt cache by keeping one focused task per chat, never switching models mid-chat, toggling off unused MCP servers between chats, using `/usage`, `/context`, `/effort`, and `/btw` for side questions, and keeping `GEMINI.md` lean. (`https://www.youtube.com/watch?v=Xj8qsdO79SU`)
- **Gemini Helium (Dec 2026 Default for Routine Edits):** Use Gemini Helium at the start of fresh chats for ~40% fewer tokens and 2× faster turns; pair with Antigravity `v2.42.0` Browser Picker (`Add to Chat`) and Image Pinch Zoom for Arabic diacritic QA.
- **UI Overhaul "First Screen Only" Rule + `SlopMonster`:** Redesign and approve ONE screen (Home) before rolling styles out to other screens; run `ItsssssJack/SlopMonster` (`python3 tools/deslop.py`, MIT, `$0`) before launch to remove robotic AI phrasing from revert copy.
- **Empathy-Centred UX Principle:** Keep onboarding validating, palettes calm, offline privacy explicit, and prayer consistency tracking non-punitive.
- **Vaibhav's 5 Core Habits + Logan's Score-and-Fix Loop:**
  1. Spell out exact "done" criteria + output folder; 2. Require visual/browser self-checks; 3. Give swarm workers separate folders; 4. Route simple repeat work cleanly; 5. Fix bugs via screenshots or **30-second voice-over screen recordings** (`watch` skill).
  - **Score-and-Fix Loop:** On big features or games, prompt: *"Score this out of 100 against top apps in its category, list what costs the most points, fix the top 3, and re-score until the score stops climbing."*
  - **Pixel-by-Pixel Reference Fixing:** Attach a target UI/art reference and have Antigravity compare live screenshots side-by-side against the reference until framing and colors match.
- **Spec-Driven Development (EARS Format):** For major new features, store 1-page specs in `/specs/[feature].md` with Outcome, In Scope, **Out of Scope**, Constraints, Prior Decisions, `WHEN [trigger], the system SHALL [response]` rules, and pass/fail Acceptance Criteria.
- **Google Stitch + REA (UI & Interactive 3D Patterns):**
  - **Google Stitch** (free UI screen designer): Design studio-grade mobile screens and connect via Stitch MCP (`https://stitch.googleapis.com/mcp`) or **Export -> `.zip`** (HTML + Tailwind) directly into Antigravity.
  - **REA — Reverse Engineer Anything** (`https://github.com/morluto/rea`, free/open-source): Study real UX layouts, spacing, and loading/empty/error states before building.
  - **Google AI Studio Build Mode (Ready Now / Phase 2):** React-first visual prototyping sandbox (on the Antigravity Agent harness) with Plan & Annotation modes and clean ZIP or two-way GitHub export. Use strictly to mock up calm, non-boxy Home/Learning screens and Phase 2 Fiqh cards before wiring into our local offline codebase (never migrate the local ONNX app into AI Studio). (`https://aistudio.google.com/docs/aistudio-build-mode`)
  - **Interactive 3D Textbook Pattern:** Turn structured manuals (Wudu, Salat postures, Shia Fiqh scenarios) into browser 3D step-by-step guides where users spin models, pull apart layers, and tap labeled parts.
- **Free Antigravity Skills to Install On Demand:**
  - *Phase 1 Polish:* `webapp-testing` (`npx skills add https://github.com/anthropics/skills --skill webapp-testing`) and Emil Kowalski's UI motion skill `emil-design-eng` (`npx skills@latest add emilkowalski/skills --skill emil-design-eng`).
  - *Phase 2 Video & 3D:* `watch` (`github.com/oxbshw/watch-skill`), `rea-video` (`github.com/JuneYaooo/rea-video`), `shot-director` (`github.com/AustinZ21/cinematic-skills`), `threejs-skills` (`npx skills add cloudai-x/threejs-skills`), `studio-3d-webgl-craft` (stylized toon 3D dioramas), and `hyperframes` (`npx skills add https://github.com/heygen-com/hyperframes --skill hyperframes`).
- **Free Local Helper CLIs:** `Node.js` (v22+), `FFmpeg` + `FFprobe`, `Python 3` (`uv`), `yt-dlp`, `Playwright`, `edge-tts` (`uv tool install edge-tts`), and `Kokoro` (free local TTS + auto-trim dead air >150ms).
- **Vaibhav's 7-Step No-Timeline Video & 3D Pipeline (Phase 2):**
  1. Study 2–4 reference videos (`watch` + `rea-video`) -> write a measured Style Bible.
  2. Lock a visual 4x4 storyboard (`storyboard_preview.jpg`) via `/plan` or `/grill-me` before building.
  3. Generate 4K textures, cutouts, or pop-up parallax layers via Nano Banana.
  4. Lock a single shared geometry/material contract (`src/contract.js` or `contracts/scene_spec.py`) first; enforce deterministic `window.__setTime(t)` clocks (no `Math.random()`), **100% local offline Three.js bundling** (never external CDNs), and automatic **WebGL2 fallback**.
  5. Build Draft 1 via `/swarm`, verify visually + `npx hyperframes check`, back up `./Backup/r01/`, retire the swarm, and polish in one chat.
  6. *Blender Cycles Render Speed Hack:* Run single-agent (never swarm on one GPU) with smart keyframes, lower samples + `OpenImageDenoise`, and FFmpeg Lanczos upscaling.
  7. Save finished looks as reusable skills via `/learn`.

### 4.2 Dan Kieft's Step-by-Step Filmmaking & Animation System (Adapted to $0 No-Higgsfield Stack)
- **Prompting Brains (Use in Gemini / Dedicated Gem — NOT inside `GEMINI.md`):**
  - `Film-Director-Brain.md`: 3-step pipeline — (1) Story -> `script.html`, (2) Neutral-grey Facial Lock -> 3-panel Character Sheet -> 3/4 Location Plates, (3) Locked Shot Prompts (`@tag` definitions -> Scene context -> Technical block -> CUTs -> RULES; positive color names only; exhaustive POV body-part exclusions; explicit non-reaction guards).
  - `Image Prompt Engineer v3`: 60–140 word cinematic prose prompts, Anti-Bokeh deep-focus stack for realism, using **Nano Banana 3 (included on AI Pro)** as our primary image engine.
  - `cartoon-master-style` + 4 Supporting Skills: Master visual style guide + character sheets (3-panel G-panel), empty location plates, prop sheets, and animation prompts.
- **Step-by-Step Asset & Consistency Rules (Preserved Exact Techniques):**
  - *Face Lock First:* Generate dead-on facial close-up on flat **18% neutral grey** with shadow-free clinical light (never white, which overexposes; frame neck-up when needed to avoid false content flags).
  - *Character, Location & Prop Anchors:* Build 3-panel turnaround sheets from the locked face; generate empty **3/4 angle** location plates (never flat head-on) + **Schematic Spatial Maps (`map_[location]`)** to lock geography; create **State Variants** (e.g., `hero_wet`) as image edits rather than asking video AI to improvise; shoot prop sheets front + top-down on 18% grey.
  - *4 Core Animation Methods:* (1) **Start & End Frame** transitions, (2) **Scene Continuation** (using the last frame/screenshot as the next clip's start frame), (3) **6-Panel Storyboard Method** (generate 6-panel grid first, animate from it), and (4) **The Restyle Method** (restyle one base sheet into Pixar 3D, Studio Ghibli, 90s Cel Anime, Arcane, Spider-Verse, or Claymation).
  - *Blender 3D Camera Reference Method:* Build rough low-poly 3D scenes & exact camera paths in free Blender (or via Blender MCP), screenshot angles to restyle into anchors via Nano Banana, and feed the rough Blender MP4 into video AI so complex camera moves (like First-Person Sajdah -> Grave -> Barzakh -> Day of Judgment) never drift.
  - *Voice Consistency Trick:* Record or generate 5-second **black-screen MP4** voice samples (not MP3) as `@Video1`/`@Video2` voice anchors (also notes `fish.audio` as a voice option).
  - *Draft-First & Model Selection:* Always test cheap Draft Mode first and pick the right model per style (e.g., Kling 3.0 for simple shots, Minimax for 2D motion graphics/anime) using Dan's free selector (`https://ai-video-model-selector.vercel.app/`).
  - *AI Video Editing & UI Sound Design:* Auto-trim dead space/breaths leaving ~1 frame between cuts; generate B-cam/C-cam angles from A-roll; and write **frame-by-frame synchronized UI sound design prompts** (crisp clicks, silky swishes, rounded pops, zero music) for clean app animations.
- **Dan's 3 Free Custom Tools + Style Explorer (Saved Links):**
  - `https://aicameracontrol.com/` — 100% free interactive 3D staging room (WASD/mouse, Bird's-Eye, FOV lens, 1–2 poseable subjects) for exact Wudu, Salat, and Fiqh Scenario camera angles without Blender.
  - `https://aicameramovements.com/` — 100% free visual library of 46 camera movements across 7 categories (First-Person View, Crane Down, Infinite Zoom, Pass-Through, Orbit) with copyable prompts.
  - `https://ai-world-builder-nine.vercel.app/` — Interactive "living storybook" UX blueprint (inspiration for our Pre-Journey Prayer Overview; run the actual workflow for $0 in Gemini using `Film-Director-Brain.md`).
  - `https://cartoon-prompts.vercel.app/` — 100% free library of 35 paired animation styles + 3-panel G-panel templates.

### 4.3 Complete Free & Student AI Tool Directory (Zero-Higgsfield Stack)
- **Free Chinese & Open Image Generators / Upscalers / Layer Tools:**
  - **Nano Banana 3 (Google DeepMind — AI Pro, Primary All-in-One):** Handles character sheets, location plates, native 4-channel RGBA transparent PNGs, automatic layer splitting with inpainting, exact hex-code color locking, 8K upscaling, and live editable SVGs in one place—replacing separate Hugging Face upscalers, layer-peelers, and SVG converters. (`https://blog.google/innovation-and-ai/models-and-research/gemini-models/nano-banana-3/`)
  - **Overflow Backups Only:** Keep `https://perchance.org/ai-text-to-image-generator` (unlimited brainstorming) and `https://huggingface.co/spaces` (free open image/video backup only if daily quotas run out).
- **Free AI Video Generators & Directories:**
  - **Google Flow (Veo 3.1 Lite & Gemini Omni Flash 1.2)** — 50 free daily credits for start/end frame transitions with built-in audio (keeping Hugging Face video Spaces strictly as overflow backup).
  - **Google Vids 25 Free AI Videos Promo (Deadline Jan 31, 2027):** Personal Google accounts get 25 free Omni 2.1 Flash + Lyria 3.5 videos through **Jan 31, 2027** (`https://blog.google/products-and-platforms/products/workspace/vids-25-videos-offer/`) — use in January to draft Pre-Journey Overview clips at `$0`.
  - **Hugging Face Video Spaces** (`https://huggingface.co/spaces`): `Wan2.2 14B Fast`, `Wan 2.2 Studio · AI Scene Planner` (image-to-video + audio), `MiniMax-H3 Turbo Fusion`, `pi-H3`, and `CodecOPSD H3 Ref2VA` (reference-to-video with audio).
  - **Additional Free Video/Web/Audio Tools:** `https://digen.ai/`, **Kling** (free credits for start/end frame animation), **Google Vids** (`https://docs.google.com/videos/u/0/`), **`https://theresanaiforthat.com/`** & **`https://theresanaiforthat.com/@taaft/video-generator/?ref=header`** (AI directory with free image/video filters), **Ronin Editor** (`https://ronineditor.com/` — free local AI video editor for Phase 3 Arabic lessons), **Fuzz Puppy** (`https://www.fuzzpuppy.com/` — free background music remover for AI videos), and **Jade M's local Qwen 4 (`Ollama`/`Atomic Chat`/`llama.cpp` 16GB setup) + `Crimson` faceless-short skill** (for $0 offline short-form reels).
- **Free 3D Web Design Inspiration (Viktor Oddy Workflow):**
  - `https://motionsites.ai/` (free animated 3D hero prompts like *3D Character Studio* & *Retrofuturist* for cursor-tracking web experiences) and `https://getdesign.ai/` (design inspiration).

### 4.4 Male ("Brother") Voice Production Workflow
- **Tool:** **Google AI Studio Speech Playground** (`https://aistudio.google.com/generate-speech`) running **Gemini 3.8 Flash TTS** (Single-Speaker mode, WAV download) — NOT Google Flow.
- **Method:** Use the Voice Library (Arabic/English) or Voice Design to define a permanent calm, warm male teacher voice; keep delivery cues in style instructions (never inside the script box).
- **Shia Prayer & Tajweed Guardrail:** Ready directly for English explainers, spiritual reflections, Wudu/Fiqh walkthroughs, and Prayer Companion audio. For Quranic verses and Wajib Arabic Adhkar, always provide 100% fully vowelized Arabic (full Tashkeel) and audit every clip by ear for Makharij (`ح` vs `هـ`, `ع` vs `أ`, Madd, Hamzatul Wasl), keeping Teacher Dashboard / human Qari audio as backup wherever AI flattens Tajweed.

### 4.5 3-Layer Mobile Animation Architecture & Mission-Aligned Gamification (Jason Lee Workflows — Adapted for React 19 PWA)
- **Stay on React 19 + Vite 7 PWA** (no need for Claude Code, React Native, or Expo right now; all 3 layers run smoothly on mobile Safari/Chrome):
  1. **Layer 1 — UI Micro-Motion & Physics ($0 forever):** Pure code (CSS/Motion springs guided by `emil-design-eng` + Browser Gyroscope API) for wiggling next-step buttons, fluid progress meters, and phone-tilt responsiveness.
     - **CSSVG (`https://cssvg.com/`):** Free visual SVG timeline editor exporting **0 KB runtime** CSS `@keyframes`, SMIL, or React JSX (~1.5 KB files) for breathing rings, lantern glows, and checkmarks without loading Lottie.
  2. **Layer 2 — Dynamic Theme-Aware Celebrations ($0 forever, zero watermark):** Download free **Lottie JSON (`.json`)** files from `https://lottiefiles.com/free-animations` into `public/animations/` without manually recoloring them on the site. Build a reusable `<ThemedLottie />` React wrapper that reads our active CSS theme variables (supporting **all preset themes AND user-created custom themes**) and dynamically swaps the JSON's RGB color arrays at runtime so every sparkle, checkmark, and confetti burst matches the user's exact theme.
  3. **Layer 3 — Interactive Mascot & Growing World (Phase 2/3):** **Rive CLI** + `@rive-app/react-canvas` (MIT runtime; free local CLI builds; $9/mo annual tier only needed at public launch to remove Rive splash screen) so interactive characters stay tiny, crisp at any size, and respond to touch/cursor instead of bloating the PWA with dozens of heavy AI videos.
     - **Rive CLI + RML (Rive Markup Language):** Lets Antigravity write, data-bind, and Git-version interactive Rive state machines as plain text; revisit in Phase 2 whether Rive alone can replace `<ThemedLottie />` (Layer 2) to keep the offline iOS Safari bundle leaner. (`https://www.youtube.com/watch?v=G2TGQF57eoY`)
- **Preserved Mission-Aligned Gamification Concepts (Phase 2 & 3):**
  - **"Unroll Your Prayer Mat" Interactive Onboarding:** New reverts pick woven Prayer Mat (*Sajjadah*) colors, tap 3 times to unroll it with themed Lottie sparkles, and gently place a *Turbah* on top.
  - **Phone-Tilt Serene Courtyard Welcome Screen:** Crisp SVG lantern or Prayer Mat gently floating over rippling water/starlight driven by the phone's gyroscope + touch ripples.
  - **The "Lantern of Noor" & Growing Masjid Courtyard Sanctuary:** Completing the 5 daily prayers (Fajr, Dhuhr, Asr, Maghrib, Isha) fills a glowing Lantern of *Noor* with rising light particles; mastering prayer levels and streaks gently blooms a peaceful Masjid Courtyard Sanctuary unlocked with Hasanat (strictly warm and encouraging — never punishing or guilt-tripping if a prayer is missed).
  - **Interactive 2D/2.5D Sanctuary Hub (Balanced "Middle-Ground" Design — Phase 2/3):**
    - **Core Concept:** An illustrated, serene 2D/2.5D virtual sanctuary (built with lightweight Rive/SVG + subtle parallax—NOT a heavy 3D walkable house) where the user's custom avatar relaxes across distinct visual zones that unlock as they progress: **Prayer Corner**, **Wudu Fountain**, and **Library Shelf**.
    - **Zero Daily-Use Friction Rule:** Always keep a permanent 1-tap Bottom Navigation Bar (`Pray` · `Learn` · `Guides` · `Sanctuary`) so busy users can jump straight to a prayer or Fiqh guide in 1 tap. Tapping a zone inside the Sanctuary uses a crisp, under-300ms zoom/fade transition—NO mandatory slow avatar walking or long POV door-opening sequences blocking access to tools.
    - **Spiritually Meaningful Decoration:** Users spend Hasanat and streaks to gently personalize their sanctuary with peaceful, *khushu'*-aligned items (woven prayer mats, *Turbah* styles, brass lanterns that fill with rising *Noor* as daily prayers are completed, Arabic calligraphy frames, courtyard plants, and glowing books/guides that physically appear on the Library Shelf as the user completes lessons and Fiqh guides).

### 4.6 Grounded Shia Scholarly Library Workflow ("Mode Maker" from Inkling Kit — Phase 3)
- Use `yt-dlp` caption extraction + structured episode notes + strict quote-provenance rules (quote only exact lines with source/timestamp, mark unverified details `[check]`, never invent Hadith or speak as a scholar) to organize teachings from Al-Islam.org, Sheikh Panahian, Sheikh Habib al-Kadhimi, Ayatollah Misbah Yazdi (*Ascension to Infinity*), Sheikh Mohammad Shomali, and Sayyid Muhammad Baqir Qazwini for the Prayer Companion and Treasure Chests.


## Mistake-Specific Teacher Audio Explanations + Synced Visual Letter Callouts (Phase 3)
- **Goal:** Upgrade the single generic `_expl` audio per phrase into tailored, mistake-specific teacher voice explanations paired with lightweight animated visual callouts (circling or highlighting the exact *shaddah*, *harakat*, *Madd*, Sun-letter `ل`, or *Hamzat al-Wasl* `ا` in sync with the audio—achieving a live tutor "pointing at the mushaf" experience without heavy video screen recordings).
- **2-Tier Audio Playback (Phrase-Specific Priority + General Safety Net):**
  1. **Priority #1 — Phrase-Specific Custom Recording (`{phraseId}_{ruleId}`):** Always check first for a tailored teacher recording specific to that exact phrase and mistake (e.g., `fatiha_5_shaddah` explaining *"stress on the ya — iyyaka, not iyaka"*, or `fatiha_7_harakat` explaining *"fatha adds an 'a' — an'amta, not an'amtu"*).
  2. **Priority #2 — General Rule Backup (`rule_{ruleId}`):** Only if a phrase-specific recording has not been recorded yet, seamlessly fall back to a general teacher explanation for that rule (`shaddah`, `madd`, `harakat`, `sun_moon`, `wasl`, `two_h`, `ayn`, `tafkheem`) so no coaching card ever lacks offline audio while recordings are being added.
- **Mobile Storage & UX Guardrails (Zero Bloat / Zero RAM Impact):**
  - **Voice compression:** Auto-compress saved explanation clips on the server/recorder into lightweight mono **48–64 kbps `.mp3`/`.m4a`** (~90–120 KB per 15s clip, ~10× smaller than raw `.wav`, so even 150+ clips stay around ~15 MB total).
  - **On-demand loading + single-voice filtering:** Never bundle all 150+ clips into initial app load; fetch a clip on demand when its card is played and cache it offline (with an optional *"Download all voice tips"* toggle in Settings), loading only the user's selected Brother OR Sister voice.
    - *Caching note:* Serve `_expl` clips via **on-demand runtime caching** (rather than upfront Workbox precache) so initial offline install size stays lean on iOS Safari.
- **Lightweight Synced Visual Animations (Zero-Video Alternative to Screen Recordings):**
  - While a mistake-specific explanation audio plays, drive smooth CSS/SVG animations synced to `audio.currentTime` using tiny JSON cue points (e.g., circling the exact `ّ` *shaddah* mark, circling the silent `ا` of *Hamzat al-Wasl* or silent Sun-letter `ل`, pulsing a missed short vowel like `أَنْعَمْتَ`, or animating a stretch underline under a *Madd* vowel like `الضَّالِّينَ`).
  - **Arabic Cursive-Joining Safeguard:** Render animated circles/arrows/highlights using an SVG/bounding-box overlay (rather than naive inline spans that can break Arabic cursive letter joining on iOS Safari).
  - **Superadmin / Teacher Recording UI:** Auto-list only the applicable mistake-rule slots for each phrase (derived from `tajweedTargets.js`), support Sister & Brother tracks, and include an easy visual cue-marking flow (tap/click the target letter/diacritic during playback to save animation start/end timestamps without manually editing JSON).


## Playbook-Backed Engineering & Media Upgrades (Planned by Phase)

### Phase 3: Mistake-Specific Teacher Audio & Synced Visual Callouts
- **Shared Contract First (`src/contract.js`):** Before coding multi-file Phase 3 features, lock one shared contract file defining exact mistake IDs, teacher audio slots, timing structures, and SVG callout props so frontend and backend snap together cleanly.
- **Audio Compression & Loudness Leveling (`FFmpeg`):** Install `FFmpeg` (`winget install Gyan.FFmpeg`) so teacher recordings automatically convert from large `.wav` files into lightweight mobile `.m4a`/`.mp3` clips normalized to `-14 LUFS` (consistent volume across every verse and mistake tip).
- **Zero-Drift Audio-to-Visual Sync:** Slave SVG letter/diacritic highlight animations directly to `audioEl.currentTime` using saved millisecond timing maps (eliminating JS timer drift so visual callouts stay locked to spoken explanations).
- **Calm Editorial Style Spec (`STYLE_BIBLE.md` + Preview Gate):** Define a warm, calm motion grammar (Vox-inspired highlighter sweeps, clean leader lines, zero bouncy springs) and approve a static visual preview before coding animations.
- **Automated Mobile Visual QA (`webapp-testing`):** Add the free Playwright `webapp-testing` skill to automatically inspect `390×844` mobile screenshots for overlapping Arabic text, clipped buttons, or console errors.
- **Asset Generation Fallback Rule:** Whenever generating custom icons or illustrations with `Nano Banana 3`, include an automatic fallback to clean inline vector SVGs if Google's image server returns HTTP 503.

### Post-Phase 3: Interactive Scenarios, Scaling & Launch Media
- **Pre-Launch Audio Compression (`.wav` → `.m4a` AAC):** Keep recording and running Voice Studio in uncompressed PCM WAV during development for maximum clarity; once all prayer phrases (including Tashahhud & Tasleem) and Brother/Sister variants are finalized, run a one-time batch conversion to iOS-safe **AAC-LC (`.m4a`, ~96–128 kbps)** (and update `AudioManager.js` / server lookup paths) to shrink the offline PWA audio bundle from ~30–44 MB down to ~4–6 MB before public launch.
- **Lock Hard-Won Fixes via `/learn`:** After completing major stability milestones (such as iOS Safari mic/audio playback), run `/learn` so Antigravity saves those exact rules globally across future sessions.
- **Batch Phrase Audits via `/run-workflow`:** Once the Phase 3 SVG callout & coaching template is finalized on one verse, use `/run-workflow` on a lighter model to batch-audit or generate consistent metadata across all 20+ prayer phrases.
- **Interactive Prayer Scenarios (Live Web Motion, Not Heavy MP4s):** Build prayer posture/scenario guides as lightweight, self-paced React/SVG editorial cards (keeping offline PWA storage small for iOS Safari) rather than bundling large MP4 files in the Service Worker cache.
- **Welcome Explainer & Launch Reels (Playbook 2 Video Loop):**
  - *Optional in-app welcome clip:* Maximum 1 short (20–30s) intro video, compressed for mobile web (`< 3 MB`) or streamed online-only—using real human voiceover (never `edge-tts`).
  - *External launch videos:* Use Playbook 2's 7-step loop (Vox editorial or SaaS Launch style + own voiceover) to create 30–60s promo and "How It Works" Shorts for landing pages and social media.(maybe)

### Additional Tool & Asset Notes (by Phase)
- **Post-Phase 1 UI Polish & Phase 2:**
  - **UI UX Pro Max Skill (`ui-ux-pro-max-cli`, `uipro init --ai antigravity`) + `3Dviz Pro Max`:** Free MIT design skill with updated RTL/Arabic support and accessibility checklists for a dedicated UI modernization pass after mobile audio stability is finalized (and `3Dviz` for Phase 2 Three.js scenes). Repo: `https://github.com/nextlevelbuilder/ui-ux-pro-max-skill`
- **Phase 2 Visuals & 3D Assets:**
  - **Rami AI Photo Motion:** Free, 100% offline Chrome tool (ONNX Runtime Web + Depth Anything V2 Small) to turn single static illustrations (Masjid, Lantern of Noor, Wudu steps) into gentle 4-second 2.5D parallax clips with $0 API cost.
  - **Peter Yang `/video-explainer` Skill (`petergyang/video-explainer`):** MIT-licensed HyperFrames skill with automated QA checks and frame-pinned browser review for Phase 2/launch explainers (paired with our own human voiceover rather than TTS).
  - **Hunyuan 3D 3.6 & Google Flow (`Gemini Omni Flash 1.2`):** Free options for crisp low-poly `.glb` assets (Turbah, Lantern) and external launch/storyboard video drafts (never bundle heavy MP4s into the offline iOS cache).
  - **Lightweight 3D Assets:** Use `hoainho/img2threejs` (Apache-2.0) to generate tiny procedural Three.js code props (Turbah/Lantern) with zero heavy `.glb` files, and `microsoft/TRELLIS.2-4B` (MIT, via free Hugging Face Spaces only) for translucent PBR lantern materials.
  - **Mobile WebGL2 Guardrails:** Reference `zakky8/web-optimization` (MIT, `<120` draw calls) + R3F Mobile Lite Mode (Matcap materials, DPR caps, off-screen pausing, poster-first loading) and alpha-WebP cutouts over minimal fog/lighting (inspired conceptually by 2.5D layered scenes—never copy unlicensed repo code).
- **Phase 3 Synced Visual Callouts & Tracing:**
  - **Motion SVG Path-Drawing (`motion.path` + `pathLength`):** Animate open-centerline SVG strokes over Arabic letters/diacritics in sync with `audioEl.currentTime`—strictly as an **overlay layer** so iOS Safari never breaks cursive Arabic letter joining, and reusable for guided Arabic Alphabet tracing. Docs: `https://motion.dev/docs/react-svg-animation`
  - **Pofton Arabic RTL SVG Animation (Niche Static Use):** Free browser tool for letter-by-letter Arabic RTL SVG/Lottie reveals without breaking cursive letter joining (great for static hero headers like an animated Bismillah; keep React + Motion SVG overlays for dynamic audio-synced Tajweed callouts). (`https://www.youtube.com/watch?v=58vkJe-t5Uc`)
- **Post-Phase 1 / Phase 2 Engine Upgrades:**
  - **Word-Boundary Hamzat al-Wasl Pause Detection:** Use `tajweed-v2` frame timestamps (`TajweedV2TestWorker.js` + `AudioAnalysisService.js`) so strict `>430ms` Wasl pause checks fire only on actual Hamzat al-Wasl junctions while allowing natural breaths after `عَلَيْهِمْ` on long verses like `Fatiha 1:7`.
- **iOS Safari PWA Storage, Push & Gyroscope Guardrails:**
  - Save progress immediately to `idb-keyval` (iOS lacks Background Sync and can evict unvisited browser caches after 7 days), gently prompt **Add to Home Screen** before Phase 3 reminders, and call `DeviceOrientationEvent.requestPermission()` inside the direct *"Unroll Your Prayer Mat"* tap over HTTPS to unlock phone-tilt parallax on iPhones.

### Next Up — Mobile UI Overhaul (Carry-Over Notes)
- Extend the reassuring *"your letters and vowels were clear and valid — the remaining points only reflect natural voice tone, pace, or mic acoustics (`MFCC`)"* note to all error-free `80–95%` passes.
- Replace the native `<audio controls>` bar on Teacher's Explanation (`LearningView.jsx`) with a clean custom Play button matching `AudioPlayer` so iOS Safari never needs a manual scrub-to-play nudge.


### Deferred Guided Repetition Upgrades (Step 3 / Future Polish)
- **Karaoke-style active verse highlighting on multi-verse steps (`link`, `milestone`, `full`):** Dynamically highlight/border whichever verse card is actively being recited during teacher audio playback so non-Arabic readers can visually follow along instead of staring at static cards.
  - *Implementation note:* Transitions are already exact when playing separate verse clips back-to-back. For single continuous recordings uploaded in `TeacherDashboard` (`_link_`, `_milestone_1_3`, `_full`), add a lightweight *"Tap to mark verse start"* timestamp marker tool rather than rough word-count estimates so highlights never drift out of sync.
- **Sunlit Courtyard directional link connector (Step 3 UI pass):** Replace the plain `↓` arrow between stacked verses in `GuidedRepetition` with a soft, theme-tinted Sunlit Courtyard directional connector (e.g., delicate hairline + subtle downward chevron/botanical motif) that elevates the design while keeping unmistakable downward flow.

---

### Phase 2 — Retention & Transfer Upgrades (Scheduled After Remaining 5 Sections' `chunks` & Step 3 Sunlit Courtyard UI Polish)
- **Calm Spaced-Review Nudges (Forgetting Curve):** Track `lastPracticedAt` per section in `ProgressService`. When a completed section hasn't been reviewed in 3 / 7 / 14 days, surface one calm, dismissible *"Quick 2-min refresh"* card on Home linking to a quick mixed round or 1× Full Run. *Guardrail:* Zero guilt streaks, red warning badges, or punishing decay bars.
- **Screen-Off Transfer & Full-Raka'ah Rehearsal:**
  - Add a subtle `"Full Memory (Hide English too)"` option in `GuidedRepetition` (hiding both transliteration and English during `"Your turn"`, with `Tap to peek`) to bridge from screen-assisted recall to pure prayer-mat memory.
  - Add a `"Full Raka'ah Flow"` rehearsal chaining completed sections in prayer order (*Takbir → Al-Fatiha → Al-Ikhlas → Ruku → Standing → Sujud → Tashahhud*, respecting Simple vs. Full Mode) to practice cross-section transitions without duplicating `GuidedRepetition` code.
- **Ear-to-Meaning Audio Recall (`chunk.audio`):** Populate the existing optional `chunk.audio` hook with verified human teacher clips (Brother/Sister voice, `<audio playsInline>`, never robotic browser TTS) and add a **`Listen → Meaning`** audio-only mode in `FindThePieceGame` (only shown when chunk clips exist for that section) so learners map spoken sound directly to meaning during Salat.
- **Animated Posture Transitions in Prayer Sanctuary Focus Mode (Phase 2/3):** Add lightweight Lottie/Rive animations or short offline-cached WebM/MP4 clips showing smooth transitions between prayer postures (such as lifting/lowering hands during *Takbir* or moving from *Qiyam* to *Rukoo*) while keeping the offline PWA bundle lean.
