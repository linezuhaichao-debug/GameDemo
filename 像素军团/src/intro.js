import {musterRequest} from './musterTrial.js';
import {trialRequest} from './snowTrial.js';
import {factoryRequest} from './factoryTrial.js';
import {MUSTER} from './muster.js';
import {SNOW} from './snowline.js';
import {FACTORY} from './factory.js';

// 开场地图沿用三处地标，基地和前线的解锁条件独立于地标名。
export const INTRO=[
  {pin:'HOME',def:MUSTER,request:musterRequest,cleared:s=>!!s.flags.MUSTER_CLEAR},
  {pin:'DEPOT',def:SNOW,request:trialRequest,cleared:s=>!!s.flags.SNOW_CLEAR},
  {pin:'BRIDGE',def:FACTORY,request:factoryRequest,cleared:s=>s.nodes.DEPOT.cleared}
];
export const nextIntro=s=>INTRO.find(stage=>!stage.cleared(s));
