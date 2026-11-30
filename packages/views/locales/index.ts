import { inspirationPrivacyLocales } from "../inspiration/privacy-locales";
import { workbenchLocales } from "../workbench/locales";
import { customModelsLocales } from "../custom-models/locales";
import { recordingCardLocales } from "../recording-card-private/locales";
import en from "./en";
import zh from "./zh";
import ja from "./ja";
import zhHant from "./zh-Hant";
import ko from "./ko";

export const RESOURCES = {
  en: { translation: { ...en, workbench: workbenchLocales.en, inspiration_private: inspirationPrivacyLocales.en, customModels: customModelsLocales.en, recordingCard: recordingCardLocales.en } },
  "zh-Hans": { translation: { ...zh, workbench: workbenchLocales["zh-Hans"], inspiration_private: inspirationPrivacyLocales["zh-Hans"], customModels: customModelsLocales["zh-Hans"], recordingCard: recordingCardLocales["zh-Hans"] } },
  "zh-Hant": { translation: { ...zhHant, workbench: workbenchLocales["zh-Hant"], inspiration_private: inspirationPrivacyLocales["zh-Hant"], customModels: customModelsLocales["zh-Hant"], recordingCard: recordingCardLocales["zh-Hant"] } },
  ja: { translation: { ...ja, workbench: workbenchLocales.ja, inspiration_private: inspirationPrivacyLocales.ja, customModels: customModelsLocales.ja, recordingCard: recordingCardLocales.ja } },
  ko: { translation: { ...ko, workbench: workbenchLocales.ko, inspiration_private: inspirationPrivacyLocales.ko, customModels: customModelsLocales.ko, recordingCard: recordingCardLocales.ko } },
};
