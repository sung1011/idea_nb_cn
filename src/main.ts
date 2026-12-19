import { createApp } from 'vue'
import app from './app.vue'
import { registerAppServiceWorker } from './logic/offlineAudioCache'
import './style.css'

createApp(app).mount('#app')
registerAppServiceWorker()
