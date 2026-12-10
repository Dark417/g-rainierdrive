// The real page: the browser shell around Rainier Drive.
import { startShell } from './shell';
import { chaseCameraConfig, game } from './games/rainier-drive';

void startShell(game, { cameraConfig: chaseCameraConfig });
