import { useState, useEffect } from "react";
import { getNotebookOfferStatus, NotebookOfferState } from "../utils/notebookOffer";
import { useSettings } from "../context/SettingsContext";

export function useNotebookOffer(overrideEnabled?: boolean): NotebookOfferState {
  const { settings } = useSettings();
  const isEnabled = overrideEnabled !== undefined ? overrideEnabled : (settings.notebook_offer_enabled !== false);
  const [offerState, setOfferState] = useState<NotebookOfferState>(() => getNotebookOfferStatus(isEnabled));

  useEffect(() => {
    // Immediate sync
    setOfferState(getNotebookOfferStatus(isEnabled));

    const interval = setInterval(() => {
      setOfferState(getNotebookOfferStatus(isEnabled));
    }, 1000);

    return () => clearInterval(interval);
  }, [isEnabled]);

  return offerState;
}
