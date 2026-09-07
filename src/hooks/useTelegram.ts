import { retrieveRawInitData, parseInitDataQuery } from "@tma.js/sdk-react";
import { config } from "../utils/config";

export const getTelegramLaunchData = () => {
  try {
    const initDataRaw = retrieveRawInitData();

    if (initDataRaw) {
      const initData = parseInitDataQuery(initDataRaw);

      return {
        TMA: true,
        initDataRaw,
        initData,
        user: initData.user,
      };
    }
  } catch {
    // Telegram's regular in-app browser is not a Mini App session.
  }

  return {
    TMA: false,
    initDataRaw: config.tgRawData ?? '',
    initData: null,
    user: null,
  };
};

const useTelegram = () => getTelegramLaunchData();

export default useTelegram;
