import React, { createContext, useContext } from 'react';
import { useSelector } from 'react-redux';
import { useOnlineNameMask } from '../../hooks/useOnlineNameMask';
import { colyseusService } from '../../store/colyseusService';
import { findLocalPlayer } from '../../utils/localPlayer';

const GameContext = createContext(false); // isPractice boolean

export const GameProvider = ({ isPractice, children }: any) => (
  <GameContext.Provider value={isPractice}>{children}</GameContext.Provider>
);

export const useGameData = () => {
  const isPractice = useContext(GameContext);
  const { playerName, sessionId, ...lobbyState } = useSelector((state: any) => state.lobby);
  const practiceState = lobbyState.practiceState;

  const activeState = (isPractice && practiceState) ? practiceState : lobbyState;
  
  let players = activeState.players || [];
  let selectedPlayers = activeState.selectedPlayers || [];

  // In practice mode, everyone present is selected
  if (isPractice && practiceState) {
    selectedPlayers = players.map((p: any) => p.id);
  }

  const { visibleName } = useOnlineNameMask();
  players = players.map((player: any) => ({ ...player, name: visibleName(player) }));

  const myPlayer = findLocalPlayer(players, sessionId, playerName) || players[0]; // fallback for practice if name mismatch

  const sendAction = (msg: any) => {
    if (isPractice) {
      colyseusService.sendPracticeGameAction(msg);
    } else {
      colyseusService.sendGameAction(msg);
    }
  };

  return {
    players,
    playerName,
    myPlayer,
    selectedPlayers,
    timer: activeState.timer || 0,
    sendAction,
    isPractice
  };
};
