// Prints every fixed line as JSON: npx tsx scripts/nemesis/voice/lines.mts > lines.json
import { allVoiceLines } from "../../../lib/nemesis/voice-lines";
console.log(JSON.stringify(allVoiceLines()));
