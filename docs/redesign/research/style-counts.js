const fs = require('fs');
const paths = ['src/components/layout/Layout.jsx','src/components/layout/Sidebar.jsx','src/components/layout/ThemeToggle.jsx','src/pages/HomePage.jsx','src/pages/BlogPage.jsx','src/pages/ReadsPage.jsx','src/pages/ProjectsPage.jsx','src/pages/ResumePage.jsx','src/components/blog/PostsSection.jsx','src/components/blog/AgentAttribution.jsx','src/components/define/DefinableArticle.jsx','src/components/define/DefinitionPopup.jsx','src/index.css','src/App.css','tailwind.config.js','public/index.html'];
for (const p of paths) {
 const s=fs.readFileSync(p,'utf8'), lines=s.split(/\r?\n/);
 const classLines=lines.filter(x=>/className=|class=/.test(x)).length;
 const inlineStyleLines=lines.filter(x=>/style=\{/.test(x)).length;
 const utilityReferences=(s.match(/\b(?:px|py|pt|pb|pl|pr|p|mx|my|mt|mb|ml|mr|m|gap|space-[xy]|text|font|leading|tracking|bg|border|rounded|shadow|w|h|min-h|max-w|flex|grid|items|justify|transition|duration|ease|overflow|z|top|left|right|bottom|opacity|ring|outline|dark|lg|md|sm|hover|focus|active|prose|animate|hidden|block|fixed|sticky|absolute|relative|inset|whitespace|truncate|line-clamp)-[\w.[\]/:%-]+/g)||[]).length;
 console.log(`${p}\tlines=${lines.length}\tclass-bearing-lines=${classLines}\tinline-style-lines=${inlineStyleLines}\tutility-token-matches=${utilityReferences}`);
}
