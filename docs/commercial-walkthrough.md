# Commercial walkthrough

## Full route review · 18 December 2026

All eight architectural views are assembled at http://127.0.0.1:8033/?commercial=inspection.
The full film is walk.local/repair/journey-837.mp4, 837 frames at 24 fps, 34.875 seconds.
The conference, executive cabin and lounge moves each used Seedance 2.0 Mini, four seconds, 480p setting, silent, quoted and charged 2 credits. The delivered frames are 864 × 496. Each move starts from the actual previous endpoint and uses the selected room reference. Balance after the final job is 39.25 credits, reserve 30. Total spend under the latest 24-credit batch is 16 credits.

The full route remains an inspection preview. The repaired entrance, trimmed reception and known corridor geometry change persist. The lounge has a rapid doorway transition around its frame 57. Desktop softness increases from the workspace onward with the lower-resolution footage. Invisible surface tracking currently covers exterior, canopy and reception/corridor glass only. Additional room surface mapping and physical phone testing remain pending. These limitations prevent production sign-off.

The inspection preview now continues through the workspace. Seedance 2.0 Mini at the 480p setting delivered 97 frames at 864 × 496, 24 fps. The corridor endpoint and storyboard/5.png were supplied. The quote and charge were both 2 credits. The verified balance is 45.25, with 30 reserved. The original 720p corridor and lower-resolution workspace are available together at `/?commercial=inspection`. Conference, executive cabin and lounge remain pending.

## Current review · 17 December 2026 · corridor inspection

[Inspect through the corridor](http://127.0.0.1:8033/?commercial=inspection) or [watch the review video](http://127.0.0.1:8033/walk.local/repair/journey-453.mp4).
After the instruction to continue from reception, the corridor take used the extracted frame 68 and storyboard/4.png. It reaches the requested glass-lined hallway, but the right partition changes into another timber column and the overhead slats appear during frames 10–25. See [the detail sequence](http://127.0.0.1:8033/walk.local/repair/corridor-check.jpg) around 15.25–15.9 seconds. The edit contains 453 frames at 24 fps, 18.875 seconds including the last frame. It is isolated from the reception edit and approved route.

`node scripts/verify-journey.cjs 4 --inspection` passed 33 stops at each of seven widths, including reverse scrubbing, frame matches, pinning, overflow and a separate reduced motion check. The glass service opened on tap and click and retained frame 388 across viewport rotation at 390 and 1366 pixels. The TypeScript and Vite builds passed. Rerender with `python scripts/render-review.py --inspection` using OpenCV and imageio-ffmpeg. The reviewed ranges are in src/lib/commercial-review.json. The first inspection-only clip and all subsequent clips stay out of the normal review URL.

On the 390 × 844 touch emulator, dragging over the glass took the view from frame 388 to 404 and back without opening a panel. Aborting the request for corridor sample 90 while scrolling to frame 446 restored a 1280-pixel poster, hid the canvas and retained the Products link. At 390 and 1366 pixels, continuous scrolling from 352 to 452 and back produced no wrong-direction updates, premature unpinning or changes while stopped. This is browser emulation only.

### Reception edit

Run `npm run dev -- --host 127.0.0.1 --port 8033` in final-site with the ignored local media present.
Open [the continuous edit](http://127.0.0.1:8033/?commercial=journey) or [the review film](http://127.0.0.1:8033/walk.local/repair/journey.mp4).
The review contains 357 frames at 24 fps, with a scroll range of 14.83 seconds and a 14.875-second video including the final frame hold. The original eight-second exterior is still available at `/?commercial=forecourt`. The default approved route still ends there. No public hero change.

The local doorway repair reconstructs the view through the entrance glass and changes the lobby visible in the forecourt. Its last 40 frames are unchanged from the threshold take. The new generation used the decoded endpoint of that repaired edit, stored at `walk.local/shot-2b/end.png`, and the approved `walk.local/storyboard/3.png`. The earlier rejected six-second take was excluded.

### Current generation ledger

The 24-credit authorization covers six four-second moves at 4 credits each, starting at 55.25. It replaces earlier estimates. Stop on a continuity failure and make no paid retry. The full planned durations of 4, 7, 7, 9, 9 and 10 seconds would cost 46 credits at the checked 720p rate, 20.75 over the reserve limit.

| Move | Model | Requested | Quoted | Actual | Status | Balance | Local media |
|---|---|---:|---:|---:|---|---:|---|
| Threshold to reception | Seedance 2.0 Mini, 720p, 16:9, silent | 4 s | 4 | 4 | Partial review only | 51.25 | walk.local/shot-3/take.mp4 |
| Reception to corridor | Seedance 2.0 Mini, 720p, 16:9, silent | 4 s | 4 | 4 | Inspection only | 47.25 | walk.local/shot-4/take.mp4 |
| Workspace through lounge | Same proposed settings | 4 × 4 s | 16 budgeted | 0 | Held before submission | 47.25 | None |

The reception clip has 97 frames, no adjacent duplicates and a hard edit between frames 68 and 69. The entrance posts return and the planted column vanishes. The review keeps only samples 1–68 after the threshold. The last visible pose still has the column on the right and differs from the target image. The threshold handoff has a small alignment difference. Inspect [the cut](http://127.0.0.1:8033/walk.local/repair/turn.jpg). The final continuous pose is saved at `walk.local/shot-3/review-end-68.png`. Never chain from reception frame 96. No retry or alternative provider authorized. The 30-credit reserve is intact.

### Browser checks

Run `node scripts/verify-journey.cjs 3` with Edge and the dev server. All 25 stops in both directions combined matched decoded frames at each of 360, 390, 430, 768, 1366, 1440 and 1920 CSS pixels. The stage stayed pinned, with no early product handoff or horizontal overflow. The reduced-motion poster check passed. The invisible meeting-suite pane opened Toughened Glass & Partitions at frame 304 on 390 × 844 and 1366 × 768. Resizing to swapped dimensions with the panel open and closing with Escape retained frame 304 on both. Physical phones remain untested. The gallery and remaining rooms have not been certified for production.

## Previous plans and generation records

### Eight commercial anchors, synchronized entrance approved

Use walk.local/storyboard/1.png and entrance-v1.png (2720 × 1530) for the first shot. Keep 2.png only as the original candidate for comparison. The approved end pose shows the illuminated stair run in front of the closed doors. Finish 01–02 at the foot of the stairs. Start 02–03 with the ascent, then open the doors, clear the planter and glance left. Recheck the second leg duration before quoting it.

The entrance still consumed 0.75 credits. The first motion take completed for 8 credits (Seedance 2.0 Mini, 720p, audio disabled, job a44e0e18-d42f-4c42-b644-5289c3a95696). Balance at the end of shot 1 was 66. See the current ledger below.

First-shot review at /?commercial=forecourt. The local walk.local/forecourt-v1/take.mp4 contains 193 samples at 24 fps. The renderer uses the approved exterior PNG at zero and decoded frames 1–192 after it. Landscape preserves the whole frame. Portrait follows the central doorway. In Edge at 360, 390, 768, 1366, 1440 and 1920 px widths, nine sampled positions gave distinct images, with identical canvas output at repeated positions. The full 56-second range and handoff were tested with a fixture only. Remaining footage, physical phone verification and final surface tracking are pending. See the quality gate below before any further generation.

Only the new building is eligible for the commercial hero. Keep the four-leg footage on explicit development test URLs only. Never substitute old frames when new media is unavailable. The six selected interiors and exterior are locked. The timing map below is provisional until the doorway paths are validated.

### Production decision and quote record

#### Revised 27-credit batch — stopped at doorway continuity check

The owner approved the threshold still and revised batch. Only the first job was submitted. The later six shots remain unsubmitted. No automatic retry. The earlier 34-credit allocation and revised 27-credit allocation are not additive.

| Segment | Model | Seconds | Quote | Actual | Status | Verified balance | Local output |
|---|---|---:|---:|---:|---|---:|---|
| Foot of stairs to threshold | Seedance 2.0 Mini, 720p, 16:9, audio off | 4 | 4 | 4 | Rejected | 55.25 | walk.local/shot-2b/take.mp4 |

The job used forecourt-v1/end.png and storyboard/threshold-v1.png. The delivered 1280 × 720 MP4 has 97 frames at 24 fps and no adjacent duplicates. Its endpoints resemble both inputs, but a hard cut occurs between frame 56 (2.333333 s) and frame 57 (2.375 s). The door mat, door header, glazing grid, desk, planter, pillar and background change abruptly. Continuous playback in Edge with requestVideoFrameCallback at half speed independently confirmed both adjacent timestamps and the scene change. See shot-2b/playback-check.jpg, top right to bottom left, and shot-2b/detail.jpg. Do not use this take or its endpoint to start another generation.

The 30-credit reserve is untouched. The unused 23 credits of this batch are exactly the planned cost of the six later shots, with no allowance for a replacement. Absolute headroom above the reserve is 25.25. An identical 4-credit replacement plus those six shots would exceed that headroom by 1.75. No repeat is proposed. A future repair study should match the camera pose and visible lobby geometry on either side of the threshold before asking for new motion.

The revised route definitions use a separate threshold folder and 58 seconds across the full proposed path. acceptedShots remains 1. Only the original accepted exterior is playable. No change to public deployment.

#### Doorway revision — initial still and proposal

One approved Nano Banana 3 still at 2K 16:9, quoted and billed 0.75 credits. Verified balance 59.25 after the job, reserve 30. Count the still against the original 34-credit batch. With 6 spent on the rejected video, 27.25 remains within that cap. No new video submitted. Use the existing final frame of segment 1 and the approved reception as the endpoints of the two-part replacement, never the rejected shot.

Review the 2720 × 1530 still at walk.local/storyboard/threshold-v1.png. Compare it at http://127.0.0.1:8032/threshold-review.html in both modes. Edge tested at widths 360, 390, 430, 768, 1200 and 1440 without horizontal overflow. This comparison tests composition only.

1. **Foot of stairs to open doors.** From forecourt-v1/end.png, climb, let the centre doors open and physically track left toward the lane beside the reception desk. The fixed planter and column must shift right through parallax. The two round planters and door jambs must pass the frame edges. Verify that no wall, column or partition changes shape. End on threshold-v1.png.
2. **Open doors to desk.** Extract the approved take's real final frame. Walk along the clear aisle with the column on the right. It passes out of view through the right edge as the camera looks 25 degrees left at the illuminated stone desk. End on storyboard/3.png. Keep the desktop and portrait framing aligned with the aisle before the left glance. Check whether the left door jamb still belongs in the endpoint view.

Seedance 2.0 Mini rejects 3-second clips and quoted 4 credits for 4 seconds at 720p and 2 at 480p, audio off. Proposed replacement budget, pending approval and fresh endpoint quotes:

| Leg | Seconds | Resolution | Credits |
|---|---:|---|---:|
| Stairs to threshold | 4 | 720p | 4 |
| Threshold to reception | 4 | 480p | 2 |
| Reception to corridor | 7 | 480p | 3.5 |
| Corridor to workspace | 7 | 480p | 3.5 |
| Workspace to conference | 9 | 480p | 4.5 |
| Conference to executive | 10 | 480p | 5 |
| Executive to lounge | 9 | 480p | 4.5 |
| Remaining | 50 | | 27 |

Estimated closing balance 32.25. No extra fees or retries included. The resulting 58-second timeline would move anchor times to 0, 8, 12, 16, 23, 30, 39, 49 and 58 seconds. Do not change accepted playback until footage passes inspection. A resolution change at the threshold may be visible. Stop on quality or quote failure.

#### Original batch ledger – approved for 34 credits, stopped at the quality gate

Started at 66 credits. Verified balance after the second shot is 60. Reserve 30. The approved batch used 6 of 34 credits. No retry or new bridge image is authorized. No additional upload charge was observed. Pending rows are the original configuration estimates, not fresh endpoint quotes. All rows use Seedance 2.0 Mini, 16:9, audio off.

| Segment | Seconds | Mode | Quote | Actual | Status | Balance after (planned for pending rows) | Output under walk.local |
|---|---:|---|---:|---:|---|---:|---|
| Exterior → entrance | 8 | 720p | 8 | 8 | Complete | 66 | forecourt-v1/take.mp4 |
| Entrance → reception | 6 | 720p | 6 | 6 | Rejected, no retry | 60 | shot-2/take.mp4 |
| Reception → corridor | 7 | 720p | 7 | — | Pending | 53 | — |
| Corridor → workspace | 7 | 720p | 7 | — | Pending | 46 | — |
| Workspace → conference | 9 | 480p | 4.5 | — | Pending | 41.5 | — |
| Conference → executive | 10 | 480p | 5 | — | Pending | 36.5 | — |
| Executive → lounge | 9 | 480p | 4.5 | — | Pending | 32 | — |

Shot 2 (51b7ce5e-f4e6-404e-ba18-b14e80bdb8ff) used forecourt-v1/end.png and storyboard/3.png. The 145 decoded samples contain no consecutive duplicates. At frames 60, 64 and 68 (2.50–2.83 seconds), a stationary central planter and illuminated column dissolve into an open aisle. The glass room appears through the old wall before the camera clears the door. See shot-2/detail.jpg, third row, and shot-2/review.jpg. Do not chain from shot-2/end.png. The original five later shots alone would cost 28. Another identical six-credit take plus those five would exceed the reserve by 4 credits.

For revision, establish a threshold view that shows both the desk and the planter from the left-side walking lane. Determine where the column passes out of view before turning the camera. Validate that geometry and re-budget before another attempt.

Local review at /?commercial=showroom plays only the accepted first shot. The approved desktop opening is followed by WebP frames. The loader checks all selected files, skips sample zero at subsequent joins and uses the accepted duration for scroll distance. Local preparation uses node scripts/inspect-shot.cjs N with Edge and a development server at port 8033. Inspect geometry before changing acceptedShots. Rechecked nine points in Edge at 360, 390, 768, 1366, 1440 and 1920 px. Repeat poses matched on reverse, no horizontal overflow, maximum sampled landing delay 133 ms. No full-route test is claimed.

Decoded forecourt-v1/end.png directly from the last MP4 sample. Compare forecourt-v1/end-comparison.png, actual left and selected right. The framing is slightly offset but the canopy, closed doors, stair run, left desk and central planter are consistent. Use the actual sample for the next leg. Do not walk through the planter. Check that the ascent, door clearance and 25-degree glance fit before accepting the take.

First-shot glass and soffit regions follow nine sampled poses and use published service records only. Edge click and touch tests opened Portico Ceilings and retained progress after Escape at 1440 and 390 CSS pixels. Glass and remaining interior mappings require further verification. TypeScript and production build passed for the current code. The preview remains local, with the remaining six clips and full-route acceptance pending.

Initial configuration-only CLI quotes for seedance_2_0_mini at 16:9, with default audio at 480p and audio disabled at 720p, follow. Endpoint support does not prove eligibility or reference pricing.

| Leg | Seconds | 480p study | 720p candidate | Nominal speed m/s |
|---|---:|---:|---:|---:|
| 01–02 | 8 | 4 | 8 | 0.9–1.2 |
| 02–03 | 6 | 3 | 6 | 0.6–0.8 |
| 03–04 | 7 | 3.5 | 7 | 0.7–0.9 |
| 04–05 | 7 | 3.5 | 7 | 0.8–1.0 |
| 05–06 | 9 | 4.5 | 9 | 0.6–0.9 |
| 06–07 | 10 | 5 | 10 | 0.6–0.9 |
| 07–08 | 9 | 4.5 | 9 | 0.6–0.9 |
| Total | 56 | 28 | 56 | |

Prioritize one aligned entrance still before any motion. Use 01 as facade authority, 02 as the candidate composition and 03 as the authority on the view through the doors. Keep the stairs, canopy grid, piers, side planters and glazing aligned. Show the clear walking lane and left desk through the same operable glass doors. No branding, lettering or people. Reject any altered facade or relocated desk.

Allow at most eight continuity stills initially, one per row below plus a separate conference entrance angle. Nano Banana 3 at 2K 16:9 quoted 0.75 without references, so provisionally 6 credits. Reuse approved bridge views on both sides of each cut. A room return must travel through its entry. Never force an out-and-back through an endpoint morph. Allow 5–10 degrees pitch up and 3–5 down only for authored inspection. Require return to level before doorways. Verify floor, camera heading and entrance clearance in both orientations before each take.

Preferred first phase after separate approvals is up to 6 for stills and 28 for 720p legs 01–05. Hold 10.75 unallocated. Do not start an incomplete final cut without agreement. Full route at 720p plus eight studies would require 62 before extra clips. A 480p whole-route study is an alternative, never a production replacement. Requote actual approved inputs, no automatic retries. No production hotspots until frames, occlusion and catalogue matches are reviewed.

Commercial_Walkthrough_Implementation.docx supersedes the four-leg preview below for future production. Preserve that preview for engineering only. START_HERE_Codex_Prompt.md was absent from the reference ZIP and Downloads root. All eight ZIP originals match the embedded PNGs by SHA-256. Local sheets and review page are in ignored walk.local/storyboard. From final-site run `node_modules\.bin\vite.cmd walk.local/storyboard --host 127.0.0.1 --port 8032 --strictPort`. Open http://127.0.0.1:8032/ or open the local index.html directly.

### Connections to approve

| Seconds | Anchors | Required continuity evidence |
|---|---|---|
| 0–8 | 01 exterior to 02 entrance | Keep taller right wing, stone piers, bronze fins, timber canopy and glazing. Preserve the stair edges, canopy downlights and mullions at the approved entrance pose. |
| 8–14 | 02 to 03 reception | Show an open door with clear path around the central planter, desk on left and unbroken floor joints. Glance left 25 degrees while advancing. |
| 14–21 | 03 to 04 corridor | Return forward. Show the ceiling cove ending at the first rafter, maintain glazing and pale stone course. Treat the ring-lit room as a separate meeting room pending confirmation. |
| 21–28 | 04 to 05 workspace | Verify a right-side opening into the glass-framed workspace at a visible threshold beyond the wall panels. No opening through stone. |
| 28–37 | 05 to 06 conference | Reverse view of same workspace doorway, then face a distinct left glazed bay with the stone table, timber backdrop and cove visible. |
| 37–47 | 06 to 07 executive | Return via same threshold. Establish next left doorway, hinge clearance, desk and shelving from corridor. |
| 47–56 | 07 to 08 lounge | Exit same door. Show passage connecting at lounge right, turn to green wall and ring lights. |

Propose a single level above a descending rear grade, giving garden views near entry and elevated views at rear. Verify sill lines and exterior ground levels first. If rejected, obtain a separate vertical connection design. At 20–30 degrees/s a pair of 90 degree turns consumes 6–9 seconds alone. Extend later legs after blocking distances. No morphs or hidden cuts. Hold 1.6–1.65 m above each tread, 28 mm equivalent, level roll and neutral pitch except authored inspections.

### Framing and renderer contract

Landscape centres at 50%. Proposed 390×844 portrait source centres in order are 50, 50, 33.5, 49, 54, 52, 51 and 54 percent. Follow aisle and doorway before reframing to desk or table. A portrait crop removes both wings and many door edges. Review full-width opening or a dedicated approved composition before motion. 01–02 are 1672×941. Interiors are 941–1024 px wide, 507–555 px high. Obtain full-size matching masters before final encoding. The review page tested 16 crop images with no horizontal overflow at 360×780, 390×844, 768×1024, 1366×768, 1440×900 and 1920×1080 in Edge. This checks stills only.

Use native scroll over 7 mobile or 8.5 desktop stage heights plus the sticky stage. Clamp elapsed travel divided by measured travel to [0,1]. Map to approved seconds and round progress times (frame count minus one). Settle exactly after 80 ms mobile or 120 ms desktop smoothing. Restore progress on rotation and dialog close. Bound adaptive decoding, provide poster and reduced motion. Reproject approved polygons with the identical crop, suppress occluded fragments and offer 48 px list controls. Confirm catalogue applicability before linking any surface. Test reverse parity, focus, touch, fallback, timing, memory and real phones after footage exists.

### Cost and decision gate

Local sheets cost zero. The brief's 119.25 and previous session's 74.75 are conflicting historical balances. At 74.75 only 44.75 would be available above reserve assuming no other adjustments. Reconcile ledger and use the lesser of 90 minus cumulative spend and live balance minus 30. Previous 5-credit shots are no quote for longer legs. Approve entrance, route, bridge stills and crops before motion. Price each bridge separately, then a short entry and a turn test, then each remaining clip including returns. Recheck model endpoint support, duration, eligibility and exact cost before each authorization. No uploads, retries or generation authorized by this review.

## Historical engineering notes

## Current local review

Run npm.cmd run dev -- --host 127.0.0.1 --port 8031 --strictPort and open /?commercial=entrance. The previous corridor cut is at /?commercial=original. Media lives in ignored walk.local. No production deployment.

Active route: approach → lobby → turn → arrival. Each folder holds 121 samples (0–120), sharing endpoints across a 481-frame timeline. The 5-credit generated pivot advanced toward the desk and is excluded. The replacement samples a stationary virtual camera at 90 degrees horizontal field of view across perpendicular D2 and R90 faces. The connecting walnut return is inferred. The turn uses lobby/120.jpg and arrival/0.jpg with a reconstructed corner. Run node final-site/walk.local/render-turn.cjs from the workspace root with Edge, Playwright Core and the local server running to reproduce the ignored preview frames. Review corner seams, floor reflections, threshold glass and door operation before release. Do not claim measured architectural reconstruction. Glass, portico and workstation interactions are illustrative local catalogue links only. No material certifications inferred.

Three new shots at 5 credits each, remaining balance 74.75. Local Edge checks passed at 360, 390, 430, 768, 1366 and 1920 CSS pixels for sampled indices, repeat pixel checks on reversal, horizontal overflow and opening the workstation entry from Explore Materials. Physical phone testing pending. Earlier review notes below are historical.

## Approved reception revision

D2.png (SHA-256 02E8DF53BDD48069CEEDC29EBB5DDB6FB5152A8211C84AE60AA52A094AE9F73D) supersedes D for future work. Retain the original preview for comparison. The new route is A → B2 → D2 → right-facing view → F. From directly in front of reception rotate 90 degrees clockwise in place, then advance through a clear doorway to the workspace. No sideways travel or corridor. Verify the proposed opening against the existing glazing before motion. Review B2 sightlines against the new pendant, lounge and illuminated counter. The right-facing view is pending approval to generate. Earlier route and budget notes below are historical.

## Approved storyboard and motion preparation · 17 December 2026

This revision supersedes the original Bangalore reference, hypothetical floor plan, still-generation proposals and pending approval notes below. Keep those as planning history only. The original text-generated A is the permanent exterior reference. Never use the Pinterest photo or local test footage for generation. Desktop and adjusted portrait compositions approved for motion preparation. No motion spending approved yet.

Local originals in walk.local (SHA-256)

- A.jpg  6F6B3303085D85DEDF08FC9F49F5B46A12D5F65DE97E9F2ABF4BD98205912987
- B2.png  275749CC46A589DD503F50DDBF0230E5312FD55A41AF15C7731A14AC17176F9A
- D.png  0130E5A2E04FA793BEB3D3ABCF8A6704FE828360E193FA5CAB7CE903327475AD
- E.jpg  50EC0F330482C34B014DB33208BF7E2B12214AAD1C1B870641129EF65DE0D031
- F.jpg  428246B56EB8971FD014AD0966255E059730DDE06F40B7F9548C1D30C34EA9F9

Use storyboard-desktop.png and storyboard-framed.png. The portrait centre fractions for A, B2, D, E and F are 0.500, 0.383, 0.655, 0.470 and 0.424. These are still targets only. Track the actual opening and counter during motion. Keep A centred, cross the steps, approach the left door pair at B2, and face the central desk at D. Pass right of the desk, turn toward E with glazing on the right and follow the pale floor to F, where carpet begins. No vinyl, rafter or other material claims without client evidence. Keep commercial interactions disabled until the client confirms catalogue matches.

### First test pending separate approval

Kling 3.0 Omni Frames, B2 start and D end, Standard, 5 seconds, 16:9, sound off, multi_shots false. Existing job references quoted at 5 credits. Recheck before spending. Current balance 113.75 after 6.25 spent on stills. Cap 90 cumulative, reserve 30. One take only. No retries.

Single uninterrupted five-second stabilized architectural walk at human eye height, constant lens and level horizon. Approach the left pair of framed glass doors from the landing, moving forward with a gentle step left. The two leaves of that pair swing inward on their outer hinges before the camera reaches them. Keep the central fixed pane, right doors, transom and sidelights stationary. Pass only through the clear opening. Near jambs move past the camera edges with natural parallax. Continue into the lobby and gently aim back toward the existing centred stone reception counter, matching the final view while still advancing slowly. Preserve the same white orchid on the left and black monitor on the right, amber wall wash, pale floor level, dark frames, timber soffit, glazing and evening exposure. No people, graphics, text, cuts, dissolves, artificial zoom, glass penetration, warped geometry or moving furniture.

Inward swing is proposed, not established by the stills. Check hinge motion and clearance before crossing, fixed centre glass, uninterrupted floor plane, frame-by-frame desk stability, crop safety and reversed movement. Reject if the camera intersects glass or if the entrance changes geometry. Do not start D to E until review.

# Commercial walkthrough · review sheet

17 December 2026 · Planning and local verification only. No generation or uploads authorized. Residential work is excluded. The Bangalore photograph defines the exterior. AERIS informs rendering practice only. PixVerse is disposable engineering footage.

## 1. Storyboard and segmentation decision

Target 20 seconds of source motion. Scroll selects the frame in either direction. Timecodes describe the edit, not automatic playback. Use four independently approved takes. The two-leg comparison below is historical only. All motion, including tests, is blocked by section 8.

| Time | Shot and direction | Evidence and transition check | Candidate focus |
|---|---|---|---|
| 0–5 | A → B2. Approach the photographed corner diagonally, pass B at the foot of the steps, climb and level out on the landing. | Master + A + B2. Track canopy corners and step edges. Preserve the initial upward view until the entrance fills the view. | Glazing then canopy |
| 5–10 | B2 → D. Cross C between stationary open leaves, reveal reception to the left while walking straight. | B2 + D. Same door clearances, reflections and floor line through the threshold. | Suppress pins at jambs, then show ceiling |
| 10–15 | D → E. Look back toward the clear aisle, round the right corner and face along the corridor. | D + E. Desk passes left. Check partition posts crossing the foreground in sequence. | Vinyl floor then glass |
| 15–20 | E → F. Follow the corridor through the open bay, angle left into the workspace and ease to rest. | E + F. Continue the same partition pitch, floor direction and window rhythm. | Desks then blinds |

B and C are checkpoints inside shots, not mandatory stills. At B2, D and E maintain forward velocity through the join. Ease only on departure and arrival. Inspect the last and first 12 frames of adjoining takes at normal speed, slowly and backwards. Compare parallel lines, horizon, exposure, motion direction and displacement per frame. Remove only a genuinely duplicated boundary frame. Reject pauses, disappearing posts, invented floors, moving fixtures or concealed cuts. End frames constrain endpoints only.

| Option | Control and risk | Cost basis |
|---|---|---|
| Two 10 s Pro takes A → D and D → F | One splice and longer uninterrupted movement. First take must solve stairs, door and left reveal without B2 conditioning. Second must solve the corner and office without E conditioning. A failed corner costs a full 10 s retry. | 2 × 12.5 = 25 historical, retry 12.5 |
| Four 5 s Pro takes | Three splices risk speed resets and exposure changes. B2 and E become actual inputs. A single turn can be corrected independently. Check stair pace before committing. | 4 × q, retry q. Equal at q = 6.25, not a confirmed quote. |

Kling O3 FLF supports one start_image and one end_image, 3–15 s, no independent intermediate guide here. Camera direction is prompted, not a measured path. Seedance 2.0 Mini supports 4–15 s and extra image references within nine total including endpoints. Use only if an intermediate checkpoint is demonstrably missing and separately approved. Its motion does not validate Kling. Prefer a Standard Kling test in the same family at the historical five-credit tie. Stop on failed joins and report the specific defect.

## 2. Single architectural identity sheet · revision 1

Sections 2–4 form one controlled record. The only locked source is the original Bangalore photograph, identical to walk.local/master.jpg (SHA-256 EDEE3BF6A53A5D520741C554FD857F2C5FB29299BA81960A17C269553B052238). The plan, samples and generated views await approval. Record each approved file hash, revision, approval date and annotated feature positions here. Never change an approved detail silently. Explicitly reopen affected views and repeat joint review after any authorized correction.

| Key | Hold across views | Evidence required to lock |
|---|---|---|
| G1 | Roof, storeys, mullion intersections, illuminated fins and grey cladding | Trace over master and registered A |
| G2 | Canopy bays, centre door axis, jambs, steps, plants and landing elevation | A/B2 alignment and B2/D sightline |
| G3 | Lobby wall returns, ceiling battens, fixture axes and floor junction | Plan, D and E with approved finish samples |
| G4 | Partition spacing, open bay, board seams and perimeter window heads | E/F sightline and approved partition and floor samples |
| G5 | Reception desk west of aisle, fixed workstations outside path, blind positions | Annotated plan with furniture footprints before D and F |
| L1 | Cool blue exterior, charcoal frames, warm amber reflections and interior light | Master sky and shadow direction, matching exposure at each join |

**Observed in the supplied 736 × 1104 master.** Retain the oblique low viewpoint, silhouette and roof projection, storey count, blue glass and dark grid, illuminated corner fins on the right, solid grey cladding on the left, dark base, glowing canopy, steps, planted edges, paving, tree framing and dusk reflections. Trace visible bay boundaries, mullion intersections, canopy divisions, step nosings and planter corners over the master locally before signing off A. Number bays from the fin corner outward on each face. Carry that same index through the turn. Do not infer cladding composition, glass grade, actual dimensions or hidden bays from colour.

**Proposed, subject to review before interiors.** Freeze a marked plan and sample board with the client. Use an open central double doorway with two fixed sidelights, approximately 2 m clear, unobstructed landing and level threshold. Match visible posts to A before fixing widths. Set landing, lobby, corridor and workspace to level 0, plaza below by the photographed stair rise. Rise only on stairs. Maintain a 1.6 m interior eye height and level horizon. Match the master lens first, then lock the field of view. No forced eye-level reprojection at A or focal-length animation.

Place reception west of the arrival aisle. Use proposed stone through the lobby, a flush change to approved vinyl at the corridor mouth and continuous boards running east into the workspace. Align reception rafters with the approach. Continue a warm linear ceiling light around the corner above a clear aisle. Use equally spaced dark glazed cabin posts north of the corridor, an open final bay and desks outside the walking line. Repeat the approved exterior window grid at the north perimeter. Keep the warm interior/cool evening balance, shadow direction, reflections and white balance stable. Confirm the unseen north facade, ceiling heights, door leaves and all finishes before rendering them.

## 3. Conceptual plan

Proposed metres, not survey data. Door centre is (0,0). North is inward, east is right. Yaw clockwise from north. A is approximate and yields to the source perspective.

```text
                         N ↑      proposed perimeter windows
                                   ┌─────────────────────┐
                                   │ desks     F ↗ desks │
  ┌──────────────────┬─ glass bays ┴─── opening ─────────┤
  │ reception   turn └────→ E ──────────↗                │
  │    desk     D ↑       eastbound aisle                │
  │               ↑  ┌───────────────────────────────────┘
  └── sidelight ─ C ─┘
                 B2       canopy / level landing
                 B        steps
                   ↖ A    forecourt
```

| Point | Proposed x,y | Look and motion | Desktop 16:9 | Mobile portrait |
|---|---|---|---|---|
| A | +2,−7 | NW toward entrance, original pitch | Full roof, fins and steps, extend sides only | Preserve original corner and door, use uncropped master poster if needed |
| B | 0,−3 | N, gradually pitch down | Both planter edges and canopy | Central stair and canopy axis |
| B2 | 0,−1 | N, level | Both jambs and lit soffit | Clear opening, no marker on edge |
| C | 0,0 | N through door | Passing jambs and floor seam | Keep aisle visible, pins off |
| D | 0,+4 | Look 25° left, travel N | Desk left, next opening right | Desk edge and overhead rafters near centre |
| E | +3,+6 | E, yaw 90° after radius turn | Cabin grid and floor joint | One full post and lower floor patch |
| F | +8,+8 | NE, yaw 45° | Open bay, desks and blinds | Window head above nearest desk |

For centred cover use s = max(viewWidth/sourceWidth, viewHeight/sourceHeight). Project normalized (u,v) to (viewWidth/2 + (u−0.5) × sourceWidth × s, viewHeight/2 + (v−0.5) × sourceHeight × s). At 390 × 840 a 16:9 source exposes only u ≈ 0.369–0.631. Test 360, 390, 430, tablet, laptop and wide crops before motion. Never stretch to fit. Use separate approved mobile framing/tracks when essential context is lost. Keep whole targets of at least 48 × 48 CSS px clear of safe areas, copy and controls. Hide clipped, occluded or ambiguous pins, never clamp them to unrelated surfaces. Provide a keyboard/touch-accessible alternative list for hidden targets.

### Responsive framing contract · required before Image A

Desktop and mobile have equal approval status. Archive the complete 736 × 1104 portrait unchanged. At A use the full 2:3 photograph as the mobile composition reference. Verify the original region against the proposed 1984 × 1116 landscape plate at (624, 6) if those dimensions are delivered. Recalculate from the actual file otherwise. Never stretch, redraw or crop the original to manufacture the wide shot.

A centred cover of that landscape plate at 390 × 844 retains about 516 source pixels across, losing about 220 of the original 736. Panning alone cannot recover both sides. Fit the full original region at the opening with a quiet matching matte above and below where necessary. Preserve the roof, side fins, planted steps and destination together. Check the handoff from poster to first moving frame at identical registration. Reject a sudden scale change. If a full-bleed portrait would need extra scene content, propose a dedicated rendition for approval. Do not generate duplicate mobile stills or footage by default.

| View | Desktop and portrait review together | Destination to protect |
|---|---|---|
| A | Full master region, facade grid, fins, steps and canopy remain recognizable | Entrance on the approach axis |
| B2 | Lit soffit and both jambs frame the clear opening | Sightline through the door toward reception |
| D | Retain the desk edge, overhead sample and an unobstructed right return | Mouth of the east aisle |
| E | Retain a complete glazed bay, post and enough floor to read the pattern | Open bay leading to desks |
| F | Keep workstation, window grid and blind head identifiable | Final window bay and resting view |

For each candidate, simulate desktop 16:9 and portrait before approval. After individual sign-off save local lossless previews in walk.local/review/<revision>/<scene>/ for desktop 1920 × 1080, phones 360 × 800, 390 × 844 and 430 × 932, tablet 768 × 1024 and laptop 1366 × 768. Include landscape rotation checks. Record actual source size, source hash, viewport, fit, visible rectangle, anchor, product visibility and reviewer decision. Keep originals untouched and use a separate overlay copy for safe areas and labels. No generation credits for previews or review sheets.

### Cinematic renderer acceptance

- Use native touch and wheel scroll. No gesture interception, automatic drift, horizontal document overflow or forced zoom. Keep browser pinch zoom available. The same scroll position must select the same frame in either direction and hold at rest.
- Use the approved path for both layouts. Begin with centred framing. Where necessary annotate per-rendition frame numbers and normalized source anchors along the real path, including B, C and the D → E turn. Interpolate on the displayed frame, never against elapsed time. Do not introduce synthetic camera travel or zoom. Inspect every intermediate destination and product, including transitions between crops.
- For a rendered source rectangle with origin (x0,y0) and dimensions (rw,rh), use one uniform scale s and draw offset (dx,dy). Project a source point (uW,vH) to (dx + s × (uW − x0), dy + s × (vH − y0)). Share the transform between image, markers and previews. Reject anchors outside the visible image, including matte regions.
- Select an appropriate approved source resolution for rendered size, device pixel ratio, connection and memory. Start with the poster. Keep the current decoded frame until its replacement is ready. Bound the decode queue and cache by both count and decoded bytes, including in-flight work. Start with at most three concurrent decodes, radius three on phones and six on larger displays. Evict distant frames, release stale resources and downshift before memory pressure. Measure memory under repeated fast reversals on hardware.
- On rotation capture normalized progress, selected marker and focus before reflow. Recompute sticky travel, safe areas and transform, map the same progress into the new rendition, restore the corresponding scroll offset only inside the active walkthrough and repaint before revealing pins. Avoid resetting to frame zero or moving the page outside the hero. Tolerance is one frame. Repeat with the sheet open and closed.
- Reduced motion, unsupported canvas and unrecoverable loading failures must offer a static, correctly fitted poster, readable text, catalogue access and onward navigation without a blank scroll region. Test reduced motion at startup and during use, as well as a missing poster.

## 4. Catalogue and interactive surfaces

Read all 14 local products and 17 published service defaults in src/lib/platform/catalogue.ts and service-showcase.ts. Local Edge detail checks are marked **route**. These confirm names and destinations only. API base URL was absent, so remote publication and exact installed products remain unverified. Each reference below is required before approving the corresponding design.

| Type and exact name | Slug | Category | Visible placement | Required evidence | Status |
|---|---|---|---|---|---|
| Service · Glass Elevation Systems | glass-elevation | Glass & Aluminium Works | A–B blue facade | Master and approved elevation detail | route, confirm scope |
| Service · Canopy Works | canopy-works | Structural & Fabrication Works | B–B2 projection | Master and underside detail | route, confirm scope |
| Product · Rafters & PVC Ceilings | rafters-ceilings | Ceilings | D overhead reception strip | Actual approved rafter sample and installed view | route, pending match |
| Product · Vinyl Flooring | vinyl-flooring | Flooring | Turn to E, lower aisle through F | Selected sample and laying direction | route, pending selection |
| Service · Toughened Glass & Partitions | toughened-glass | Glass & Aluminium Works | E cabin fronts | Approved partition elevation and post detail | route, pending system |
| Service · Modular Workstations & Office Cabins | modular-workstations | Interior & Workspace Solutions | E–F bay and desks | Installed workstation and aisle plan | route, pending layout |
| Product · Customized Roller Blinds | roller-blinds | Window treatments | F window heads | Approved fitted blind and fabric | route, pending selection |
| Product · Profile Doors | profile-doors | Doors | Fixture only | Matching actual interior profile needed | route, excluded from commercial door |

Do not assign ACP Cladding Elevations (acp-cladding) from appearance alone. No exact standalone product records identified for curtain wall assembly, fins, canopy, entrance glass doors, stone, glazed partitions or workstations. Request client evidence and either a matching approved service or a new published entry. Leave unmatched areas untagged. No second flooring product, artificial landscaping or decorative substitutions.

Surface contract: unique id, experienceId, kind (product/service), slug, accessible label, visible frame range, per-rendition normalized keyframes and hidden intervals. Interpolate on the displayed frame, including in reverse. Resolve visible products via useLiveCatalogue() → /products/$slug and published services via useLiveServices() → /services/$slug. Suppress missing or unpublished items. Freeze position while open, use a desktop side panel or mobile sheet, approved copy, imagery, available variants/specs only and existing detail/enquiry links. Restore focus and frame on close. The local fixture demonstrates service dispatch using Portico Ceilings. This does not confirm commercial material selections.

### Invisible material interactions

The clean photograph or frame is the resting state. No symbols, dots, pulses, persistent material labels or annotations baked into media. Show ?Tap or click materials to explore.? once and fade it on exploration. Keep a discreet Explore Materials button available throughout, including on the fallback poster. List approved published items even when their corresponding surfaces are currently inaccessible.

Trace actual visible edges with normalized source-space polygons. Use corresponding vertices in consistent order between keyframes. Interpolate at the displayed frame in either direction. Mark hidden intervals explicitly for occlusions, turns or unreliable geometry. Split partially obscured surfaces into separate visible regions where needed. Never extend an invisible target over adjacent materials. Apply the same crop and scale as the media, recomputing on resize and rotation. Suppress offscreen or tiny fragments and require a usable 48 by 48 CSS pixel area for direct touch. Prefer list access over enlarging a small surface. Keep controls above regions.

On fine pointers use a pointer cursor and a faint local highlight only during hover. Provide visible keyboard focus and native Enter/Space activation. A single click or tap opens the existing desktop panel or mobile sheet. Show brief pressed feedback. Cancel pointer activation on swipes, scroll, cancellation or frame changes. Preserve native vertical scrolling and pinch zoom. Hold the displayed frame and page position through detail view and rotation, restoring focus on dismissal. Use published names, photos, descriptions, offerings and approved specifications when available, with catalogue and enquiry links. No invented data.

Local fixture tracks are engineering examples only. For commercial footage trace each approved surface separately, including glazing, canopy and any confirmed interior finishes. Validate forward, reverse, turns, crop edges, occlusion, control collisions and rotation against actual footage before release. Never transfer demo coordinates to Image A.

## 5. Still sequence

Generate exactly one still at a time in A → B2 → D → E → F order, stopping for explicit individual approval after each. No text-only scenes. Recheck model inputs, limits, cost and entitlement before each job. For B2 through F use 16:9, 2k and image_references including the master, prior approved view, approved identity sheet as a visual plan, and relevant approved samples wherever supported. If references cannot fit, stop for a revised plan. Approve the proposed floor plan before revealing any unseen areas.

CLI model check, 17 December: FLUX.2 Pro Outpaint requires exactly one reference and nonzero expansion. Nano Banana 3 accepts image references. Jutsu and Property Studio Still each accept up to ten. Kling O3 FLF accepts start and end images, with the start required for an end. Schema support does not establish visual consistency or account eligibility.

Common prompt for prompt-capable stills only: “Photoreal architectural photograph of this same commercial building at dusk. Keep the approved silhouette, glazing grid, lit corner fins, canopy, steps, proportions, materials and light direction. Preserve natural perspective, exposure and scale. No added people, lettering, branding or lens effects.”

Apply only the current shot instruction. Review at full resolution and both crops before sign-off.

1. A · flux_2_pro_outpaint. Use only the original 736 × 1104 master. Extend the surroundings without changing the building. Target a 1984 × 1116 canvas (624 px each side and 6 px above and below). This is layout arithmetic, not verified CLI units. Confirm expansion units, allowable range and output dimensions before upload. No prompt or 2k flag is exposed for this model. Compare the registered central area against the original. Reject redrawn structure or changed perspective. If unsupported, stop for approval of a masked extension using nano_banana_3 with the master and an exterior-only expansion mask.
2. B2 · 3d_jutsu_angles, remove_bg false, is_inpaint false. Master + approved A. “Stand on the top landing under the same canopy, facing the open central doorway at eye level. Preserve the posts, sidelights, planters and soffit. Keep distant interior detail subdued.”
3. D · realtor_studio_still_5_5, background opaque. Approved B2 + reviewed plan and ceiling reference. “Four metres inside, look slightly left toward the reception desk and matching rafters, with the east aisle open on the right. Retain the level stone floor and warm ceiling lines.”
4. E · nano_banana_3, batch_size 1, output_format jpg, thinking_level medium. D + approved partition and vinyl references. “Look east from the rounded turn. Put the approved partition bays on the left, vinyl aligned down the aisle and the open workspace ahead. Continue the ceiling light.”
5. F · nano_banana_3, batch_size 1, output_format jpg, thinking_level medium. E + A + approved workstation and blind references. “Look slightly left through the final open bay at the desks and roller blinds. Continue the same vinyl, blue window rhythm and evening illumination.”

Outside the five-shot path, separate exception approval required before any study: A2 (Nano as E, master + A) “Preserve viewpoint and scale, adjust surrounding margins for a portrait-safe entrance.” Only for a failed mobile framing test, never an extra beat. B (Jutsu as B2, master + A) “Show the foot of the steps with the canopy bays aligned.” Only to resolve stair geometry before B2. C (Property as D, B2 + plan) “At the threshold show both open jambs, the level stone floor and desk left.” Only to resolve ambiguous depth before D. Feed approved B into B2 or C into D if used. These are not extra Kling inputs.

## 6. Motion sequence

Common motion prompt for all four video segments: “One continuous stabilized forward walk at natural pace, real foreground parallax and occlusion. Preserve all geometry, reflections, glazing divisions, light and materials. Constant focal length. No cuts, zooms, dissolves, teleportation, speed ramps or morphing. Maintain walking velocity at internal boundaries.”

Use kling_o3_flf with aspect_ratio 16:9, duration 5 seconds, sound off, multi_shots false. For each row use its first image as start_image and second as end_image. Use mode std for the single initial B2 → D test. Stop and review. If accepted for delivery, reuse it. Otherwise approve mode pro separately for each required final take. Do not assume a particular pixel resolution from the mode name. Inspect delivered metadata.

| Final order | Append to common prompt |
|---|---|
| A → B2 | Start gently from the original upward view. Walk diagonally toward the steps, climb naturally and settle the gaze level under the canopy while advancing. |
| B2 → D | Continue straight through already open doors. Let jambs pass on either side, revealing reception slightly left without crossing the desk. |
| D → E | Continue past reception, unwind the left glance, arc right along the clear aisle and face east parallel to the partition posts. |
| E → F | Advance along the glass, angle left through the open bay toward the blinds and desks, then gently come to rest. |

**Critical turn D → E.** Before proceeding to E → F, inspect every intermediate frame forward and backward. The desk must pass on the left, yaw must unwind from the left glance and turn right, partition posts must occlude in order and the floor seam and ceiling lines must stay fixed. Reject lateral slides, synthetic zooms, cuts, dissolves, substitutions or morphs in any segment. Record exact frame ranges and request a targeted decision. Never automatically retry.

## 7. Credit worksheet

Account status returned 120 credits on 17 December. Keep 30 untouched. Before every job, limit the quote to the smaller of remaining authorized spend (90 minus cumulative costs) and current balance minus 30. Include studies and corrections. Historical rates below are planning aids only. Let a be the approved outpaint quote and q the five-second Pro quote. Both are unknown. No media was uploaded for pricing. Recheck exact costs before spending.

| Item | Credits |
|---|---:|
| Outpaint A | a |
| Nano E, F at 0.75 | 1.50 |
| Jutsu B2 | 2.50 |
| Property D | 1.50 |
| Essential stills | a + 5.50 |
| One Standard threshold test | 5.00 |
| Four Pro takes at fresh unit quote q | 4q |
| Base including test | a + 10.50 + 4q |
| Optional A2, B, C combined | 4.75 |

If q = 6.25, the illustrative base is a + 35.50. Reusing an accepted Standard shot removes one q. The prior 36.25 estimate assumed a Nano exterior and is superseded. No optional studies are authorized.

## 8. Mandatory approval sequence

**Current state: master identified. No approved A, B2, D, E or F on file. No uploads, spending or motion authorized.**

1. Obtain explicit permission for specific uploads, verify balance and exact reference-based quote, then obtain spend approval for that job. Repeat for every paid step. Never treat still approval as authorization to buy another job.
2. Approve the identity sheet and samples as applicable. Record each individual approval in order. A, B2, D, E and F are all pending. Reject mismatches before continuing.
3. Only after all five individual approvals, composite three lossless PNGs locally in ignored walk.local from the approved originals and validated previews. No generative tools, architectural edits, stretching, colour grading or unapproved crops.
   - storyboard-desktop.png · one horizontal row A → B2 → D → E → F. Five equal 1920 × 1080 areas on a canvas at least 9600 × 1680. Scale proportionally and extend caption space as needed. Require matching 16:9 source framing. Under each place the scene ID and name, camera coordinates and direction from section 3, next movement, confirmed visible products and services from section 4 and feature keys from section 2. Verify labels against actual visibility.
   - storyboard-mobile.png · one horizontal row A → B2 → D → E → F using the approved 390 × 844 composition at 3× layout scale. Use five equal 1170 × 2532 portrait areas, minimum 5850 × 3200 canvas, full captions as on desktop and no additional cropping. Render directly from approved sources using the recorded transforms. Retain 360 and 430 previews alongside the sheet.
   - exterior-comparison.png · original portrait beside approved A at equal architectural scale on a canvas at least 3200 × 1500. Preserve the full portrait and complete extension. Align the original image region, compare roof and corner registration, grid, storeys, canopy, steps and planting. Keep labels outside the photos.
4. Review all three clean sheets at native size. Save separate desktop and mobile continuity decisions for every adjacent pair, including destination visibility, product identification and occlusion. On a separate annotated copy mark G1–G5 and L1 matches where visible. Check A/B2 approach, B2/D threshold and sightlines, D/E desk and turn, E/F bays and furniture. Verify patterns, ceiling geometry, lighting, perspective, every sample and both responsive crops. Record even minor discrepancies by pair, image location, expected versus observed, severity, proposed smallest correction and approval status. Flag unverifiable details. Never hide errors or regenerate automatically.
5. Block all motion including economical tests until all three sheets are complete, both continuity reviews are documented, discrepancies resolved, product and service mappings confirmed and the user explicitly approves both desktop and mobile compositions for the same storyboard revision. Any changed source or framing requires renewed review of affected previews and sheets.
6. Only then seek separate authorization for the economical B2 → D test. Review intermediate frames and joins. Approve final takes individually, require the D → E checkpoint and skip redundant tests. Stop for any price change, rejected take or reserve breach. Publication requires separate authorization.

## 9. Local renderer verification · 16 December 2026

From the opened workspace in PowerShell, with dependencies and the ignored local fixture present:

```powershell
Set-Location 'C:\Users\G.Yashwanth\Downloads\lakshmi-durga-cinematic-website\lakshmi-durga-site\final-site'
npm.cmd run dev -- --host 127.0.0.1 --port 8031 --strictPort
```

Open http://127.0.0.1:8031/?commercial=test directly. If the server already occupies this port, use the running instance. This development-only route uses walk.local/master.jpg and 0.jpg through 120.jpg sampled from the supplied PixVerse MP4 at 24 fps, 1024 × 592. It tests JPEG sequence decoding and canvas presentation, not native MP4 seeking. A fresh clone lacks the ignored fixture. Never publish it.

Headless Edge 159.0.4402.55 via Playwright, local server, 1440 × 840 desktop and 390 × 840 mobile emulation with touch. Both measured 3,360 CSS px of scrub travel. Position relative to the hero top, not page zero, matters.

| Check | Observed result |
|---|---|
| Forward/reverse and accuracy | Instant scroll to frames 0, 30, 60, 96, 120, 96, 60, 30, 0. After 400 ms at each, progress and canvas PNG serialization matched a separate canvas drawing the expected decoded JPEG at all 9 stops per viewport. This checks fixture indexing, not the source extraction. |
| Hold | After returning to 0, pixels unchanged after 800 ms on both. A separate 390 px wheel test advanced to frame 57 then reversed to 27. Frame 27 and scrollY 840 held during a 500 px wheel attempt with the dialog open and after Escape. |
| Tracking | Desktop centre coordinates for 0/30/60/96 were (626,395), (614,399), (575,386), (513,373). Same on return. Hidden at 120. Mobile centres (101,395), (89,399), (50,386), then hidden at 96 and 120. Crop removes the pin before its track ends. No annotated occlusion interval exists in this fixture. Semantic attachment accuracy remains unmeasured. |
| Panel | Enter opened Profile Doors, Escape restored focus to the pin. Desktop click and mobile tap reopened it and Close dismissed it. Image loaded at natural width 554 px. Product description and /products/profile-doors matched the destination reached by clicking View product. WhatsApp link pointed to wa.me, no message sent. |
| Reduced motion | Fresh 390 px reduced-motion load requested zero numbered JPEGs. One 840 px static section, 736 px source poster loaded, canvas hidden, pin absent and #products link retained. |
| Loading failure | Aborting 0.jpg produced the same static state. Aborting 60.jpg while targeting 57 did not trigger fallback. Targeting 60 directly at scrollY 1758 with the failed request produced the 840 px static state by the 1.8 s check. |

**Warm local scrub measurement.** After sampling, issued 120 ascending positions, one per requestAnimationFrame, and sampled the progress element. Desktop recorded 119 distinct readings in 1.972 s (60.3/s), mobile 118 in 1.961 s (60.2/s). Both reached 120 and remained there 500 ms later. These are distinct progress values per second, not guaranteed display FPS. Intermediate readings were skipped. No sustained reverse throughput, cold-network timing, GPU memory or physical phone benchmark was measured.

### Responsive baseline · 17 December 2026

Edge with the same local fixture. Programmatic scroll stops at 0 → 60 → 96 → 120 → 60 → 30, sampling progress after 500 ms. All six reported the requested indices and zero document overflow at those stops. Opening Profile Doors at 30 and closing it restored 30 on every size. This measures progress, not per-pixel fidelity, real touch scroll or commercial visual approval.

| CSS viewport | Pin at 96 | Panel | Frame after swapping width and height from frame 30 |
|---|---|---|---|
| 360 × 800 | Hidden | Bottom sheet | 67 · fail |
| 390 × 844 | Hidden | Bottom sheet | 64 · fail |
| 430 × 932 | Hidden | Bottom sheet | 64 · fail |
| 768 × 1024 | Visible | Side panel | 39 · fail |
| 1366 × 768 | Visible | Side panel | Not tested |
| 1920 × 1080 | Visible | Side panel | Not tested |

Historical visible pin width is 46 CSS px, below the required 48. Rotation changes progress. Both issues block release. Test the alternative list, service sheet, marker collisions, adaptive assets and memory after implementation. No connected physical Android or iOS test device was identified. Before production, repeat the matrix on available Android Chrome and iOS Safari hardware, record device, OS, browser, touch behaviour, orientation, peak memory, loading and failures. Report unavailable hardware explicitly.

## 10. Release blockers and remaining evidence

- Obtain approved high-resolution exterior, plan, sample board, interior references, usage permissions and real per-job quotes. All unseen details are proposals. The supplied portrait alone cannot substantiate unseen elevations.
- Verify current admin publication before tagging. Implement service markers and record real per-frame coordinates and occlusion ranges only after footage approval. Fixture contains one demo product, one demo service and no mobile-specific sequence.
- Validate matching frame cadence, mobile reframing and image sharpness on approved footage. Check slow/cold loads, missing poster, disconnects and recovery. Static fallback shortens the scroll range, so test position jumps on failure.
- Test physical iOS and Android touch scrubbing, rotation, safe areas, memory, sustained fast reversals, assistive technology and focus. Local simulation does not certify production performance. No commercial footage, residential changes or deployment are part of this review.


