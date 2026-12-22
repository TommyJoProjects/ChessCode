import {build} from 'vite'
import fs from 'node:fs'
const [r]=await build({configFile:false,build:{lib:{entry:'lesson.ts',name:'ChessLesson',formats:['iife']},write:false}})
fs.writeFileSync('ChessCode-guide.html',fs.readFileSync('lesson.template','utf8')+'<script>'+r.output[0].code.replaceAll('</script','<\\/script')+'</script></html>')
