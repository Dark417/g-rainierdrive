// The real page: the browser shell around Rainier Drive.
import { startShell } from './shell';
import { RESET_KEY, chaseCameraConfig, createHud, createMap, createUiControls, game, sound } from './games/rainier-drive';

void startShell(game, { cameraConfig: chaseCameraConfig, createHud, resetKey: RESET_KEY, createMap, createUi: createUiControls, sound });
