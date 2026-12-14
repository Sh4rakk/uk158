// Bouwt het 3D-model van het schip naast de pagina, zodat scrollen niet hapert.
import { bouwSchip } from './schip.js'

const { vlakken, lijnen } = bouwSchip()
postMessage({ vlakken, lijnen }, [vlakken.buffer, lijnen.buffer])
