import type { Theme } from 'vitepress'
import DefaultTheme from 'vitepress/theme'
import Layout from './Layout.vue'
import HomeView from './components/HomeView.vue'
import RoadmapView from './components/RoadmapView.vue'
import InterviewBoard from './components/InterviewBoard.vue'
import QuestionDirectory from './components/QuestionDirectory.vue'
import RelatedQuiz from './components/RelatedQuiz.vue'
import InfoGrid from './components/InfoGrid.vue'
import DocTreeExplorer from './components/DocTreeExplorer.vue'
import './custom.css'

export default {
  extends: DefaultTheme,
  Layout,
  enhanceApp({ app }) {
    app.component('HomeView', HomeView)
    app.component('RoadmapView', RoadmapView)
    app.component('InterviewBoard', InterviewBoard)
    app.component('QuestionDirectory', QuestionDirectory)
    app.component('RelatedQuiz', RelatedQuiz)
    app.component('InfoGrid', InfoGrid)
    app.component('DocTreeExplorer', DocTreeExplorer)
  }
} satisfies Theme
