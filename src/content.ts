// Every fact below comes from docs/Sarath_Anandan_-_Software_Engineer_Resume_General.docx.
// No phone number. No metrics beyond what the resume states.

export const profile = {
  name: 'Sarath Anandan',
  role: 'Software Engineer',
  focus: 'GenAI, DevOps and backend',
  interests: 'AI and cybersecurity',
  intro:
    'I build agentic RAG, multi-agent and AIOps systems as containerized, asynchronous services.',
  email: 'sarathanand619@gmail.com',
  linkedin: 'https://www.linkedin.com/in/sarath-anandan',
  github: 'https://github.com/GH0STopS',
};

export const about = [
  'Associate Systems Engineer at Tata Consultancy Services for 1.5+ years, building backend services, DevOps tooling and Generative AI applications.',
  'I develop Agentic Retrieval-Augmented Generation (RAG) and multi-agent systems with Python, LangChain, LangGraph and Neo4j, delivered on Django, FastAPI, Celery and Redis. Backend work also covers Java with Spring Boot.',
  'I take a security-first approach (Trivy, SonarQube, OWASP) and build AIOps anomaly-detection services that combine statistical and ML detectors with policy-driven alerting and replay-based evaluation.',
];

export const education = {
  degree: 'Bachelor of Computer Applications (BCA)',
  school: 'Baselios Paulose II Catholicos College, Piravom (Mahatma Gandhi University)',
  year: '2024',
};

export interface Project {
  /** Short name for `projects <name>`. */
  slug: string;
  name: string;
  status?: string;
  stack: string;
  points: string[];
}

export const job = {
  title: 'Associate Systems Engineer',
  company: 'Tata Consultancy Services',
  place: 'Chennai',
  dates: 'Jun 2025 to present',
};

export const projects: Project[] = [
  {
    slug: 'nexora',
    name: 'Nexora, Application Intelligence Platform',
    stack: 'Neo4j, LangChain, Django, FastAPI, Celery, Redis, React, D3.js, Trivy, SonarQube',
    points: [
      'Launched an Agentic RAG code-search tool by parsing 5-10 enterprise repositories into a Neo4j knowledge graph queried through LangChain agents.',
      'Extended analysis to 4 languages (Java, Python, JavaScript, TypeScript) and 4 stacks (Spring Boot, Django, MERN, MEAN) with framework-aware parsers, rendering project structure as D3.js maps.',
      'Moved long-running ingestion, embedding and analysis jobs off the request cycle with Celery workers on Redis, streaming progress to React over WebSockets.',
      'Scanned 100% of ingested repositories with Trivy and SonarQube, mapping findings to CVE, CWE and CVSS for remediation planning.',
      'Restored pipeline stability before stakeholder demos by fixing failures across task queues, callbacks, retrieval schemas and container tooling.',
    ],
  },
  {
    slug: 'pentester',
    name: 'Autonomous Security-Testing Platform (Agentic Pentester)',
    stack: 'LangGraph, FastAPI, Playwright, NVD, CWE, CVE, CVSS, EPSS, OWASP Top 10',
    points: [
      'Enabled agents to recover from failed test branches by benchmarking a fixed LangGraph state graph against a dynamic planner, and adopting the planner.',
      'Removed LLM-fabricated severity by resolving findings through CWE, CVE, CVSS, EPSS and OWASP Top 10 against the National Vulnerability Database.',
      'Unblocked browser-based testing by fixing an asyncio event-loop conflict between Playwright and FastAPI, and exposed containerized security tools as agent tools.',
    ],
  },
  {
    slug: 'agentops',
    name: 'Enterprise AgentOps and AIOps Platform',
    status: 'In progress',
    stack:
      'Python (FastAPI, Pydantic), Java (Spring Boot), PostgreSQL, OpenTelemetry, Open Policy Agent (Rego), Isolation Forest, PCA, XGBoost, DBSCAN, Ollama',
    points: [
      'Designing a multi-agent platform with agent lifecycle management, MCP tool integration and human approval for high-risk actions.',
      'Instrumenting agents with OpenTelemetry, Prometheus and Grafana, and building AIOps workflows for alert correlation, incident classification and root-cause analysis.',
      'Built a multi-detector anomaly-scoring service that scores each event with an ensemble of detectors; a logistic stacker fuses the scores, requires at least 2 detectors to corroborate a high-confidence event, and returns each score\u2019s top contributing features.',
      'Engineered Drain-style log-template mining and per-metric EWMA baselines with robust MAD z-scores, flagging low confidence when history is thin.',
      'Designed fraud-style controls around the models: honeytoken and canary tripwires, ingest-gap sentinels, exclusion of flagged events from training data, and a Rego policy that maps score, confidence and corroboration to severity tiers.',
      'Built an evaluation harness that replays labelled synthetic attack traffic, with a promotion gate that activates a candidate model only if it beats the baseline, and a guard-railed LLM threat analyst that rejects citations to event IDs outside the incident\u2019s evidence.',
    ],
  },
];

export const earlierProjects: {slug: string; name: string; dates: string; text: string}[] = [
  {
    slug: 'eyemate',
    name: 'EyeMate, blind assistant app',
    dates: '08/2023 to 04/2024',
    text: 'Built under the guidance of Corezone Solutions with Python and Android, giving visually impaired users real-time assistance and navigation features.',
  },
  {
    slug: 'inkandpaper',
    name: 'Ink&Paper, online bookstore',
    dates: '06/2023 to 08/2023',
    text: 'Developed independently with HTML, CSS, JavaScript and MySQL as a full-stack project.',
  },
  {
    slug: 'aws-iam',
    name: 'Cloud Security with AWS IAM',
    dates: 'Lab, 1.5 hours',
    text: 'Configured IAM roles, groups and policies for least privilege and multi-factor authentication, and wrote and tested JSON policies for secure resource management.',
  },
];

export const otherSkills =
  'Languages: C/C++, PHP. Tools: Cisco Packet Tracer, Nmap, Kracker, VSS. Soft skills: teamwork, problem solving.';

export const badges: {src: string; alt: string; label: string}[] = [
  {src: '/img/isc2-candidate.png', alt: 'ISC2 Candidate badge', label: 'ISC2 Candidate'},
  {src: '/img/cisco-intro-cybersecurity.png', alt: 'Cisco Networking Academy verified badge', label: 'Introduction to Cybersecurity'},
  {src: '/img/cybersecurity_administration_3.png', alt: 'Cybersecurity Administration badge', label: 'CS Administration'},
  {src: '/img/threat_analysis_4.png', alt: 'Threat Analysis badge', label: 'Threat Analysis'},
  {src: '/img/system_safeguards_5.png', alt: 'System Safeguards badge', label: 'System Safeguards'},
  {src: '/img/network_defense_6.png', alt: 'Network Defense badge', label: 'Network Defense'},
  {src: '/img/resource_specialist_7.png', alt: 'Resource Specialist badge', label: 'Resource Specialist'},
  {src: '/img/network-basics.png', alt: 'Network Basics badge', label: 'Network Basics'},
  {src: '/img/internet-protocol-basics.png', alt: 'Internet Protocol Basics badge', label: 'Internet Protocol Basics'},
];

export const skills: {group: string; items: string}[] = [
  {
    group: 'Generative AI and LLMs',
    items:
      'LLMs, Prompt Engineering, Agentic AI, AI Agents, Multi-Agent Systems, LangChain, LangGraph, ReAct Agents, Tool and Function Calling, MCP Servers, Guardrails, Hugging Face, Ollama, LoRA, Machine Learning, NLP, Computer Vision (OpenCV, MediaPipe)',
  },
  {
    group: 'RAG and evaluation',
    items:
      'RAG, Embeddings, Chunking Strategies, Hybrid Retrieval (BM25 + Dense), Cross-Encoder Reranking, HyDE, Vector Databases, FAISS, Qdrant, Neo4j Knowledge Graphs, Semantic Caching, RAGAS, LangSmith, Langfuse, Arize Phoenix, Opik, Promptfoo, LLM-as-a-Judge, LLM Tracing, vLLM',
  },
  {
    group: 'Machine learning and AIOps',
    items:
      'Anomaly Detection, Ensemble Scoring, Isolation Forest, PCA, XGBoost, DBSCAN, Logistic Stacking, EWMA and MAD Statistics, Drain Log-Template Mining, N-gram Behaviour Models, Detection Evaluation (Precision, Recall, Alert Budgets)',
  },
  {
    group: 'Java and backend',
    items:
      'Java 11+, Spring Boot, Spring Framework, Spring Security, REST APIs, Microservices, OOP, SOLID, Collections, Multithreading, JUnit, Mockito, SLF4J, Logback',
  },
  {
    group: 'Python and databases',
    items:
      'Python, Django, Django REST Framework, FastAPI, Pydantic, Flask, Celery, WebSockets, pytest, PostgreSQL, MySQL, SQL, MongoDB, Neo4j, Redis',
  },
  {
    group: 'DevOps and cloud',
    items:
      'Docker, Podman, Kubernetes, Jenkins, CI/CD Pipelines, Git, GitHub, Maven, SonarQube, Linux Administration, Bash Shell Scripting, Azure, Azure AI Foundry, AWS, OpenTelemetry, Prometheus, Grafana',
  },
  {
    group: 'Security',
    items:
      'Trivy, OWASP Top 10, CVE, CWE, CVSS, EPSS, Burp Suite, Keycloak, JWT, RBAC, Open Policy Agent (OPA, Rego)',
  },
  {
    group: 'Frontend and tools',
    items:
      'React, JavaScript, TypeScript, HTML, CSS, D3.js, Playwright, Postman, JIRA, IntelliJ IDEA, VS Code, Agile and Scrum',
  },
];

export const certs: {name: string; issuer: string}[] = [
  {name: 'Agentic AI Developer (GH-600)', issuer: 'GitHub'},
  {name: 'Claude Certified Developer, Foundation', issuer: 'Anthropic'},
  {name: 'Generative AI Engineer Associate', issuer: 'Databricks'},
  {name: 'Azure AI Apps and Agents Developer Associate (AI-103)', issuer: 'Microsoft'},
  {name: 'Azure Network Engineer Associate (AZ-700)', issuer: 'Microsoft'},
  {name: 'Certified in Cybersecurity (CC), candidate', issuer: 'ISC2'},
  {name: 'Introduction to Cybersecurity', issuer: 'Cisco Networking Academy'},
];

export const commands = ['help', 'whoami', 'experience', 'projects', 'skills', 'certs', 'contact'] as const;

export type CommandName = (typeof commands)[number];

export const projectSlugs = [...projects, ...earlierProjects].map((project) => project.slug);

// Fixed list for the rotating ghost-text suggestion ("clear" is left out on purpose).
export const suggestionList: string[] = [
  ...commands,
  ...projectSlugs.map((slug) => `projects ${slug}`),
];

export const helpText: Record<string, string> = {
  help: 'This list',
  whoami: 'Who I am, summary and education',
  experience: 'Role at TCS and the three projects',
  projects: 'Project list with stacks',
  'projects <name>': `One project in detail: ${projectSlugs.join(', ')}`,
  skills: 'Technical skills by area',
  certs: 'Certifications and badges',
  contact: 'Email, GitHub and LinkedIn',
  clear: 'Clear the output',
};
