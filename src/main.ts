// The real page: the browser shell around Rainier Drive.
import { startShell } from './shell';
import { RESET_KEY, chaseCameraConfig, footCameraConfig, createEnvironment, createHud, createMap, createUiControls, game, parseTime, parseWeather, sound } from './games/rainier-drive';

void startShell(game, {
  cameraConfig: chaseCameraConfig,
  footCameraConfig,
  createHud,
  resetKey: RESET_KEY,
  createMap,
  createUi: createUiControls,
  createEnvironment: (time, weather) => createEnvironment({ time: parseTime(time), weather: parseWeather(weather) }),
  sound,
});
