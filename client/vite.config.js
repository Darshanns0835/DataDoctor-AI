import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('.',import.meta.url))
export default {server:{
  fs:{allow:[root,fileURLToPath(new URL('../node_modules',import.meta.url))]},
  watch:process.env.DD_TEST?null:{},
  proxy:{'/api':'http://127.0.0.1:'+(process.env.PORT||3001)}
}}
