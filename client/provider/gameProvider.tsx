import { GameContext } from "../context/gameContext";
import { useEffect, useState, useCallback, useRef } from "react";
import { sessionApi } from "../src/api";
import { BANKER_OFFER_TRIGGERS, GAME_STATE } from "../helpers/constants";
import { transformSessionData } from "../helpers/utils";
import Loader from "../src/components/loader";
import BackendErrorModal from "../src/components/backendErrorModal";
import {
  joinSession,
  leaveSession,
  emitCaseOpened,
  onCaseOpened,
  offCaseOpened,
  disconnectSocket,
  socket,
  emitDealAccepted,
  onGameEnded,
  offGameEnded,
} from "../src/socket";

const GameProvider = ({ children }: { children: React.ReactNode }) => {
  const [gameState, setGameState] = useState<string>(GAME_STATE.NEW_GAME);
  const [showSelectCaseModal, setShowSelectCaseModal] =
    useState<boolean>(false);
  const [selectedCase, setSelectedCase] = useState<number>(0);
  const [openedCases, setOpenedCases] = useState<number[]>([]);
  const [caseValues, setCaseValues] = useState<Map<number, number>>(new Map());
  const [recentlyOpenedCase, setRecentlyOpenedCase] = useState<number | null>(
    null,
  );
  const [bankOffer, setBankOffer] = useState<number>(0);
  const [bankOfferMessage, setBankOfferMessage] = useState<string>("");
  const [showBankerModal, setShowBankerModal] = useState<boolean>(false);
  const [bankerLoading, setBankerLoading] = useState<boolean>(false);
  const [showLoader, setShowLoader] = useState<boolean>(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [showGameEndModal, setShowGameEndModal] = useState<boolean>(false);
  const [gameEndWinnings, setGameEndWinnings] = useState<number>(0);
  const [gameEndType, setGameEndType] = useState<
    "deal_accepted" | "all_opened" | null
  >(null);
  const [selectedCaseValue, setSelectedCaseValue] = useState<number | null>(
    null,
  );
  const [showBackendErrorModal, setShowBackendErrorModal] =
    useState<boolean>(false);

  const updateExistingSession = (sessionData: any) => {
    setGameState(GAME_STATE.PLAYING);
    setSelectedCase(sessionData.selectedCase);
    setOpenedCases(sessionData.openedCases);
    if (sessionData.caseValues) {
      setCaseValues(sessionData.caseValues);
    }
  };

  const createNewSession = async (retries = 2): Promise<void> => {
    let willRetry = false;
    try {
      const sessionData = await sessionApi.createSession();
      const newSessionId = sessionData.data.sessionId;
      sessionStorage.setItem("sessionId", newSessionId);
      setSessionId(newSessionId);
      setShowSelectCaseModal(true);
    } catch (error) {
      if (retries > 0) {
        willRetry = true;
        await new Promise((resolve) => setTimeout(resolve, 2000));
        await createNewSession(retries - 1);
      } else {
        console.error("Error creating session:", error);
        setShowBackendErrorModal(true);
      }
    } finally {
      if (!willRetry) setShowLoader(false);
    }
  };

  // Initialize session
  useEffect(() => {
    setShowLoader(true);
    const getSession = async () => {
      const sessionStorageSessionId = sessionStorage.getItem("sessionId");
      if (sessionStorageSessionId) {
        //get session data from api
        try {
          const sessionData = await sessionApi.getSession(
            sessionStorageSessionId,
          );
          const transformedSessionData = transformSessionData(sessionData);
          if (
            !transformedSessionData ||
            !transformedSessionData.gameState ||
            transformedSessionData.selectedCase === undefined ||
            transformedSessionData.selectedCase === null ||
            !transformedSessionData.openedCases ||
            !transformedSessionData.caseValues
          ) {
            await createNewSession();
            return;
          } else {
            setSessionId(sessionStorageSessionId);
            updateExistingSession(transformedSessionData);
          }
        } catch (error) {
          console.error("Error fetching session data:", error);
        } finally {
          setShowLoader(false);
        }
      } else {
        //create new session
        await createNewSession();
      }
    };
    getSession();
  }, []);

  const openedCasesRef = useRef<number[]>([]);

  useEffect(() => {
    openedCasesRef.current = openedCases;
  }, [openedCases]);

  // Socket connection and listeners
  useEffect(() => {
    if (!sessionId) return;

    // Join the session channel
    joinSession(sessionId);

    // Listen for case opened events from the server
    onCaseOpened((updatedSession: any) => {
      console.log("[Socket] Received case_opened event:", updatedSession);
      if (updatedSession && updatedSession.cases) {
        // Extract opened case numbers and values from the cases array
        const openedCasesData = updatedSession.cases.filter(
          (c: any) => c.opened === true,
        );
        const openedCaseNumbers = openedCasesData.map((c: any) => c.caseNumber);

        // Build case values map
        const newCaseValues = new Map<number, number>();
        openedCasesData.forEach((c: any) => {
          newCaseValues.set(c.caseNumber, c.value);
        });

        // Find the newly opened case (the one that wasn't in openedCases before)
        const newlyOpened = openedCaseNumbers.find(
          (num: number) => !openedCasesRef.current.includes(num),
        );

        if (newlyOpened) {
          setRecentlyOpenedCase(newlyOpened);
          // Clear recently opened case after 10 seconds
          setTimeout(() => {
            setRecentlyOpenedCase(null);
          }, 10000);

          // Check for Banker Offer Triggers logic (only on NEW opens)
          if (BANKER_OFFER_TRIGGERS.includes(openedCaseNumbers.length)) {
            setBankerLoading(true);
            socket.emit("request_banker_offer", { sessionId });
            setTimeout(() => {
              setShowBankerModal(true);
            }, 150);
          }
        }

        setOpenedCases(openedCaseNumbers);
        setCaseValues(newCaseValues);
      }
    });

    socket.on("banker_called", (offerData: any) => {
      console.log("[Socket] Received banker_called event:", offerData);
      setBankOffer(offerData.offer);
      setBankOfferMessage(offerData.message);
      setBankerLoading(false);
    });

    // Listen for game ended event
    onGameEnded((gameEndData: any) => {
      console.log("[Socket] Received game_ended event:", gameEndData);
      setGameEndType(gameEndData.type);
      setGameEndWinnings(gameEndData.winnings);
      setSelectedCaseValue(gameEndData.selectedCaseValue);
      setShowBankerModal(false);
      setShowGameEndModal(true);
      setGameState(GAME_STATE.GAME_OVER);
    });

    // Cleanup on unmount or sessionId change
    return () => {
      leaveSession(sessionId);
      offCaseOpened();
      offGameEnded();
      disconnectSocket();
    };
  }, [sessionId]);

  const updateBankOffer = (newOffer: number) => {
    setBankOffer(newOffer);
  };

  const updateSelectedCase = (newCase: number) => {
    setSelectedCase(newCase);
  };

  const updateOpenedCases = (newCases: number[]) => {
    setOpenedCases(newCases);
  };

  const updateGameState = (newGameState: string) => {
    setGameState(newGameState);
  };

  const updateShowSelectCaseModal = (newShowSelectCaseModal: boolean) => {
    setShowSelectCaseModal(newShowSelectCaseModal);
  };

  const updateShowBankerModal = (newShowBankerModal: boolean) => {
    setShowBankerModal(newShowBankerModal);
  };

  // Open a case by emitting socket event
  const openCase = useCallback(
    (caseNumber: number) => {
      if (!sessionId) {
        console.error("[Socket] Cannot open case: no session ID");
        return;
      }
      if (openedCases.includes(caseNumber)) {
        console.log("[Socket] Case already opened:", caseNumber);
        return;
      }
      emitCaseOpened(sessionId, caseNumber);
    },
    [sessionId, openedCases],
  );

  // Accept banker's deal
  const acceptDeal = useCallback(() => {
    if (!sessionId) {
      console.error("[Socket] Cannot accept deal: no session ID");
      return;
    }
    emitDealAccepted(sessionId, bankOffer);
    setShowBankerModal(false);
  }, [sessionId, bankOffer]);

  const retryConnection = useCallback(async () => {
    setShowBackendErrorModal(false);
    setShowLoader(true);
    await createNewSession();
  }, []);

  // Restart game - delete session and create new one
  const restartGame = useCallback(async () => {
    if (sessionId) {
      try {
        await sessionApi.deleteSession(sessionId);
      } catch (error) {
        console.error("Error deleting session:", error);
      }
    }
    // Reset all state
    sessionStorage.removeItem("sessionId");
    setSessionId(null);
    setGameState(GAME_STATE.NEW_GAME);
    setSelectedCase(0);
    setOpenedCases([]);
    setCaseValues(new Map());
    setRecentlyOpenedCase(null);
    setBankOffer(0);
    setBankOfferMessage("");
    setShowBankerModal(false);
    setBankerLoading(false);
    setShowGameEndModal(false);
    setGameEndWinnings(0);
    setGameEndType(null);
    setSelectedCaseValue(null);
    // Create new session
    await createNewSession();
  }, [sessionId]);

  return (
    <GameContext.Provider
      value={{
        selectedCase,
        openedCases,
        caseValues,
        recentlyOpenedCase,
        bankOffer,
        bankOfferMessage,
        gameState,
        showSelectCaseModal,
        showBankerModal,
        bankerLoading,
        showGameEndModal,
        gameEndWinnings,
        gameEndType,
        selectedCaseValue,
        showBackendErrorModal,
        retryConnection,
        updateBankOffer,
        updateSelectedCase,
        updateOpenedCases,
        updateGameState,
        updateShowSelectCaseModal,
        updateShowBankerModal,
        openCase,
        acceptDeal,
        restartGame,
      }}
    >
      {showLoader && <Loader />}
      <BackendErrorModal />
      {children}
    </GameContext.Provider>
  );
};

export default GameProvider;
