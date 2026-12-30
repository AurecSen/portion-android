# Portion

A personal food and training diary for Android 9+ and Windows. Each device keeps a separate diary. No personal weigh-ins, agent credentials or signing keys are included.

## Download version 1.4

- [Android installer](https://github.com/AurecSen/portion-android/releases/download/v1.4.0/Portion-1.4.apk) uses an up-to-date System WebView. Install over 1.1, 1.2 or 1.3 to keep the diary.
- [Quick PC preview](https://github.com/AurecSen/portion-android/releases/download/v1.4.0/Portion-1.4-PC.html) opens directly in Chrome or Edge. It has a sample diary and three phone widths. Use Quick log or the camera without a raia key.
- [Windows preview with raia connector](https://github.com/AurecSen/portion-android/releases/download/v1.4.0/Portion-1.4-Windows.zip) requires Node.js 22+. Extract it and run **Start-Portion.cmd**. Keep the console open. The site runs only at http://127.0.0.1:49427/ and sends agent requests to the US raia API. Choose **Switch to my diary** before connecting for personal use. Each browser origin and file path can have separate storage.

## Chat and meals

Type anywhere in the bottom composer to open chat. With raia selected, take a photo or attach up to six at a time. Send just the photos, or add a note, an amount, and the preparation. Include different views of one item in the same message. The app checks barcodes with Open Food Facts and asks the agent to identify the food. Enable Web Search in your agent for online product research. Source links are for checking the estimates. Verify the exact product, serving size and preparation before saving.

Messages show up immediately. Follow-ups queue while a request runs. Stop ignores a late response. It cannot recall a request already received by the service. Failed messages can be edited or retried. On Android, once sent, text and photos go to a private outbox. A foreground data transfer service handles the request while you switch apps. Reopen Portion to review. An interrupted send waits for you to retry so it won't be sent twice automatically. Outbox files are removed when saved, dismissed or disconnected, or on the next outbox check after 24 hours. Unsent drafts, edits to proposals and desktop requests stay in memory. Pictures stay out of saved diary history. Each log row shows calories and protein for the actual amount eaten.

Choose Log portion, Save meal or Both. Use Adjust to change the recipe name, batch weight, number of servings and amount eaten. For example, a four-serving batch with one serving eaten saves the full recipe and logs one quarter of every ingredient. If the cooked yield differs from the sum of ingredients, enter the measured finished weight before portioning by cooked grams. Tap a row to correct it. Save and log together is a single undoable change.

## Repeat foods

Type two or more letters in chat to search all earlier diary entries and saved meals locally. Tap a match to fill the last amount and select the grams for editing. Send to reuse it. Raw and cooked entries stay separate. Exact unambiguous repeats and known recipes can skip raia. The index is rebuilt from the active diary after an edit or undo. Removed foods disappear unless another entry or recipe still contains them.

## Daily plan

Open Plan and choose Change targets. The editable training-day template uses these **intake targets**. Use your own numbers. This table is an example, not a nutrition prescription.

| Day | kcal | Protein (g) | Carbs (g) | Fat (g) |
| --- | ---: | ---: | ---: | ---: |
| Rest | 2050 | 170 | 185 | 70 |
| Lifting | 2210 | 170 | 225 | 70 |
| BJJ | 2390 | 170 | 270 | 70 |
| Both | 2630 | 170 | 330 | 70 |
| Same every day | 2510 | 170 | 300 | 70 |

- **Training days** is the default for a new diary. Planned and completed sessions select the matching row. The fixed option keeps one target all week. Neither subtracts another deficit. Tap the calorie scale for remaining amounts and a 6:30 AM BJJ meal example.
- **TDEE includes exercise** keeps the original approach for existing installations. Select **Training days** to use the table. A change to an existing plan takes effect on the local date saved.
- **Rest TDEE + exercise** requires a maintenance estimate excluding training. Enter weight, active minutes and effort. The estimated net energy is (MET minus one) × body mass in kg × active hours. BJJ uses 5.3, 7.8 and 10.3 MET as rough proxies. The middle value is interpolated. Lifting uses 3.5, 5 and 6 MET. The user-selected fraction starts at 50% and is capped at 600 kcal. Added energy adjusts a configured carb target at 4 kcal per gram. These are editable app assumptions, not measured energy expenditure.
- Both TDEE modes use a seven-day mean if three weights are available, otherwise the latest recorded weight. Trends compares three consecutive seven-day windows when each has at least three weigh-ins. An optional weight and date goal appears beside the recent pace. The app does not automatically lower manual targets after a plateau.

## Using the diary

1. Type “I did 90 minutes of hard BJJ at 6:30 am” or “I’m lifting tonight”. Planned sessions count toward that date's target right away. Use Done or say “I lifted” to record completion in Trends. Tap Skip or say “skip lifting” to remove the plan. No check-in is required to keep the day's calorie target. Previous days from before this upgrade keep the original completed-only rule. An untimed workout has no invented start time.
2. “Yesterday I ate 2 eggs at 8 am”, “180g cooked chicken and 150g rice”, “Change rice to 120g”, “How much protein is left?”, “weight 177 lb” and “undo” work locally. Use a local date like YYYY-MM-DD, the date picker or a named weekday. Choose raw or cooked if asked. Date-relative language uses the device clock. Saved calendar dates stay attached to their events when you travel. Repeated local times at the autumn clock change are displayed by wall time.
3. Scan a package or plate and verify the suggested match. For labels giving dry weight, use the full batch before and after cooking and enter the cooked grams eaten. Create a meal from the food log or add ingredients by message. In Meals use + to reuse a serving or tap its name to change grams.
4. Plan → Travel & breaks pauses the current food log. The app asks for a return weight in the diary. No background reminders. Clearing browser or app data removes the diary.

## Optional raia integration

Use a dedicated private Task Agent with the API skill. Its configuration should follow [the response contract](desktop/Agent.md). Create an agent-scoped key in raia CX and paste it into **Plan → Assistant → raia** on your own device. A new key invalidates the saved conversation reference. Never share that key in a repository, issue or message. Remove it by selecting Quick log. Revoke lost keys in raia.

Android stores the owner-provided key encrypted using Android Keystore. Windows keeps it in memory unless you choose Remember raia in this browser. That option encrypts it in IndexedDB with a non-exportable Web Crypto key for this browser profile. Anyone able to use this profile can use the assistant. Choose Quick log and close other tabs to forget it. The standalone HTML page cannot call the raia API directly due to browser cross-origin policy. The local connector accepts only the preview origin, POST and a fixed set of conversation paths. No shared server or developer credentials are bundled. The official API can retain sent content and charge credits. A photo goes to raia only when you choose that option.

Most common training commands and edits run locally. When raia handles a request, the app sends the user's message, local time and zone, diary date, recent conversation, selected log, recent weight trend, goals, saved meal summaries and training status. Each proposed change requires review. If disconnected, you can review a copied JSON response through Assistant. Dates, nutrients and amounts are validated on device. The agent cannot run app code or silently edit a goal.

## Other assistant options and privacy

The default is local quick logging with a small generic food table and deterministic math. Use Plan > Assistant for on-device food name extraction using Qwen, or optional Gemini chat and vision using your own session key. Qwen cannot change your portion or invent nutrient values. It suggests search terms for a confirmed nutrition lookup. Gemini may bill your account. Only use it if you want Google to receive unmatched messages, recent conversation context, totals and explicitly selected images. Never commit keys or your signing folder.

Label reading uses Tesseract.js. Dish recognition uses a 101-class Swin model and cannot infer an exact portion. These run locally after downloading resources from jsDelivr and Hugging Face. Larger models need a modern device, enough memory and an initial network connection. Allow several hundred MB for optional Qwen. The desktop browser may cache downloads. A barcode or search phrase is sent to Open Food Facts and USDA FoodData Central. DEMO_KEY has low shared rate limits. Label and database values can be incomplete. Verify the food, preparation, amount and all nutrients before logging. No raia account is required.

Android stores the diary in a private SQLite database. The PC uses local browser storage. Uninstalling or clearing data removes your history. The chat transcript is limited to the most recent 50 exchanges per day. The undo action restores the last diary change during the session.

## Estimates

The goal estimate is for adults 20 or older, excluding pregnancy and breastfeeding. A TDEE that includes typical activity prevents exercise credits being counted twice. The daily deficit approximation uses 3,500 kcal per pound, capped at 500 kcal and 20% of maintenance and limited to keep the result at or above 1,500 kcal when cutting. These app limits are not personal recommendations. The estimate is recalculated with time and weight. Actual changes vary and it does not predict metabolic adaptation. Discuss individual needs with a clinician. No deficit is proposed for a goal below adult BMI 18.5.

## Build and test

Use Node 22 or later and PowerShell 7 with JDK 17, Android SDK Platform 36 and Build Tools 36.0.0. Set JAVA_HOME and ANDROID_HOME. Set PORTION_KEYS to a private directory outside the repository. The build generates a signing key on first use. Keep it secure for future updates.

~~~powershell
node build.mjs
npm install --no-save jsdom@20.0.3
node --test test/*.cjs
./build.ps1
~~~

The build creates build/Portion-PC.html and build/Portion.apk and verifies the APK signature and alignment. The tests include simulated Android persistence, date rollover, workout modes and mocked raia and Gemini responses. From the source tree run node desktop/preview.cjs after node build.mjs to preview integrations. Test the native camera and file picker on the target phone.

## References

- [2024 Adult Compendium, sports](https://pacompendium.com/sports/) and [conditioning exercise](https://pacompendium.com/conditioning-exercise/)
- [raia API guide](https://docs.raiaai.com/developers/api) and [OpenAPI specification](https://api.raia2.com/api/external/docs/openapi.json)

- [Open Food Facts contributors, ODbL](https://world.openfoodfacts.org/data)
- [USDA FoodData Central](https://fdc.nal.usda.gov/) and [API usage limits](https://api.data.gov/docs/rate-limits/)
- [NIH Body Weight Planner](https://www.niddk.nih.gov/health-information/weight-management/body-weight-planner) and [CDC adult BMI categories](https://www.cdc.gov/bmi/adult-calculator/bmi-categories.html)
- [Cronometer cooked recipe weight](https://support.cronometer.com/hc/en-us/articles/4407646573588-Mobile-Set-a-Cooked-Recipe-Weight) and [photo review](https://support.cronometer.com/hc/en-us/articles/39013533811092-Mobile-Photo-Logging)
- [MyFitnessPal meal logging](https://support.myfitnesspal.com/hc/en-us/articles/360032274592-How-to-log-food-to-your-diary) and [voice input](https://support.myfitnesspal.com/hc/en-us/articles/30332897072269-How-to-log-food-with-your-voice)
- [Tesseract.js](https://github.com/naptha/tesseract.js), [Transformers.js](https://huggingface.co/docs/transformers.js), [Swin Food101](https://huggingface.co/onnx-community/swin-finetuned-food101-ONNX), [Qwen 0.5B](https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct)
