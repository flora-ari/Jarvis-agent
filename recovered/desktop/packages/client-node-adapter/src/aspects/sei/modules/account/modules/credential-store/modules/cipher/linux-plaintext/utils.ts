import { LINUX_PLAINTEXT_PAYLOAD_MAGIC } from './consts';



const isLinuxPlaintextPayload = (payload)=>payload.length >= LINUX_PLAINTEXT_PAYLOAD_MAGIC.length && payload.subarray(0, LINUX_PLAINTEXT_PAYLOAD_MAGIC.length).equals(LINUX_PLAINTEXT_PAYLOAD_MAGIC);

;

export { isLinuxPlaintextPayload };
