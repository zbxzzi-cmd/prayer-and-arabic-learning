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
