# Portion

A personal Android food diary and matching desktop phone preview. No account is needed. The Android package targets API 36 and supports API 28+ with an up-to-date Android System WebView. The desktop version works in current Chrome and Edge. Both run the same app code.

## Get started

[Android installer](https://github.com/AurecSen/portion-android/releases/download/v1.1.0/Portion-1.1.apk) · [PC preview](https://github.com/AurecSen/portion-android/releases/download/v1.1.0/Portion-1.1-PC.html) · [All releases](https://github.com/AurecSen/portion-android/releases)

Download and open Portion-1.1-PC.html in Chrome or Edge for a sample diary with width controls and a separate empty diary. On an Android phone, open Portion-1.1.apk to install. The installed app starts with an empty diary. The two diaries do not sync. No health records or service credentials are shipped.

1. Open Plan to set maintenance calories (TDEE), weight in pounds and height in centimeters. A goal weight and date are optional. Protein, carbs and fat targets are independent inputs in grams.
2. Type “180g cooked chicken and 150g rice”. Tap Cooked or Raw when asked. Try “Change rice to 120g”, “How much protein is left?”, “I did BJJ”, “I lifted”, “weight 177 lb”, or “undo”. Log the current day or select an earlier date in the diary.
3. Use the camera to photograph or select a package. Read the label, enter the product name and grams and check the numbers. If you weigh a dry product cooked, tick the conversion option and give both batch weights. If the barcode is missing try a product name. A scan or model prediction needs confirmation.
4. In Meals, create a recipe from ingredients or save items from the diary. Choose the items to include. Enter finished weight and one serving. Use + to log one serving immediately. Undo reverses the entry. Tap a saved meal to adjust the grams or enter “200g” followed by its saved name.
5. Under Plan, Travel & breaks pauses food logging. An in-app weight check appears on return or after three days without tracking. Missed days are excluded from the average. There are no background notifications.

Tap the calorie scale to see your daily balance. Use Plan to switch between light and dark mode. The screen width controls in the PC preview change the width of the app without changing the diary.

## Assistant and privacy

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

The build creates build/Portion-PC.html and build/Portion.apk and verifies the APK signature and alignment. The tests include a simulated Android persistence interface and a mocked Gemini response. Test the native camera and file picker on the target phone.

## References

- [Open Food Facts contributors, ODbL](https://world.openfoodfacts.org/data)
- [USDA FoodData Central](https://fdc.nal.usda.gov/) and [API usage limits](https://api.data.gov/docs/rate-limits/)
- [NIH Body Weight Planner](https://www.niddk.nih.gov/health-information/weight-management/body-weight-planner) and [CDC adult BMI categories](https://www.cdc.gov/bmi/adult-calculator/bmi-categories.html)
- [Cronometer cooked recipe weight](https://support.cronometer.com/hc/en-us/articles/4407646573588-Mobile-Set-a-Cooked-Recipe-Weight) and [photo review](https://support.cronometer.com/hc/en-us/articles/39013533811092-Mobile-Photo-Logging)
- [MyFitnessPal meal logging](https://support.myfitnesspal.com/hc/en-us/articles/360032274592-How-to-log-food-to-your-diary) and [voice input](https://support.myfitnesspal.com/hc/en-us/articles/30332897072269-How-to-log-food-with-your-voice)
- [Tesseract.js](https://github.com/naptha/tesseract.js), [Transformers.js](https://huggingface.co/docs/transformers.js), [Swin Food101](https://huggingface.co/onnx-community/swin-finetuned-food101-ONNX), [Qwen 0.5B](https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct)
