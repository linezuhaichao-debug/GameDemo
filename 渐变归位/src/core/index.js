// 供无法复用网页界面的宿主直接引入。这里不依赖 DOM、Three.js 或浏览器存储。
export {STAGES,THEMES,DIFFICULTY,VERSION,daily,findLevel,label,today} from './catalog.js'
export {PHASE,Round,initialBoard,locked,minimumSteps,misplaced,score,validRun} from './level.js'
export {instruction} from './coach.js'
export {fieldFor,minDistance} from './color.js'
export {handoff,destination} from './transfer.js'
export {Journal} from '../persistence/progress.js'
export {readSettings,persist} from '../persistence/settings.js'
