import {presets,workload} from './session.js'
self.onmessage=({data})=>{
  for(const count of presets) {
    const result=workload(data.seed,count)
    self.postMessage(result)
  }
}
