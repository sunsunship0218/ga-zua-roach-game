# Central rhythm parry UI

Reference: Tango Gameworks' John Johanas, GDC 2024, Developing 'Hi-Fi RUSH' Backwards and Finding Our Positive Gameplay Loop: https://gdcvault.com/play/1034256/Developing-Hi-Fi-RUSH-Backwards . Developer interview on beat synchronization and timing: https://www2.unrealengine.com/developer-interviews/hi-fi-rush-was-inspired-by-shaun-of-the-dead-and-futurama .

The design applies the principle of a readable visual timing cue and immediate feedback to our existing three-hit parry. One logical note is presented as a symmetrical pair, arriving at the central shield at the same measured hit timestamp. The smaller future pair is dimmed. The central target is a single touch surface, at least 56 CSS px wide; keyboard Space remains supported. It is not a two-lane or two-finger input, and existing audio, chart, early/late windows, and AI remain unchanged. No new music or timing clock is introduced.
