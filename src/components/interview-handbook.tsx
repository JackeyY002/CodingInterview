import { BookOpen, MessagesSquare } from "lucide-react";
import { AREA_LABELS } from "@/lib/types";
import type { ProblemHandbook } from "@/lib/handbook-types";

const stageLabels = {
  intro: "开场",
  clarify: "澄清",
  approach: "方案",
  code: "编码",
  test: "测试",
  followup: "延伸",
};

export function InterviewHandbook({ handbook }: { handbook: ProblemHandbook }) {
  return (
    <section
      className="panel handbook-section"
      aria-labelledby="handbook-title"
    >
      <div className="icon-heading">
        <BookOpen size={21} />
        <h2 id="handbook-title">本题面试手册</h2>
      </div>
      <p className="handbook-intro">{handbook.focus}</p>
      <div className="handbook-meta">
        <span>{handbook.targetLevel}</span>
        <span>版本 {handbook.version}</span>
      </div>
      <details open>
        <summary>题意澄清与方案取舍</summary>
        <div className="handbook-clarifications">
          {handbook.clarifications.map((row) => (
            <div key={row.question}>
              <strong>{row.question}</strong>
              <p>{row.answer}</p>
            </div>
          ))}
        </div>
        <div className="handbook-paths">
          {handbook.solutionPaths.map((path) => (
            <article key={path.name}>
              <h3>{path.name}</h3>
              <p>{path.explanation}</p>
              <p className="handbook-complexity">
                时间 {path.time} · 空间 {path.space}
              </p>
              <small>{path.tradeoff}</small>
            </article>
          ))}
        </div>
      </details>
      <details>
        <summary>每个阶段，面试官在观察什么</summary>
        <div className="handbook-stages">
          {Object.entries(handbook.stages).map(([stage, guide]) => (
            <article key={stage}>
              <h3>{stageLabels[stage as keyof typeof stageLabels]}</h3>
              <p>{guide.goal}</p>
              {guide.probes.map((probe) => (
                <div key={probe.question}>
                  <small>{probe.when}</small>
                  <blockquote>{probe.question}</blockquote>
                </div>
              ))}
              <p className="muted">可以推进的信号：{guide.readyToAdvance}</p>
            </article>
          ))}
        </div>
      </details>
      <details>
        <summary>评分依据与需要的证据</summary>
        <p className="muted">
          没有观察到相应行为时标记“未充分观察”。下面是评价标准，不代表本场已经发生。
        </p>
        <div className="handbook-rubric">
          {handbook.rubric.map((row) => (
            <article key={row.area}>
              <h3>{AREA_LABELS[row.area]}</h3>
              <p>
                <strong>基本达标：</strong>
                {row.meets}
              </p>
              <p>
                <strong>表现突出：</strong>
                {row.strong}
              </p>
              <p>
                <strong>继续练习：</strong>
                {row.developing}
              </p>
              <p className="muted">所需证据：{row.evidenceRequired}</p>
            </article>
          ))}
        </div>
      </details>
      <details>
        <summary>边界测试、常见误区与延伸</summary>
        <h3>测试设计</h3>
        <ul>
          {handbook.testDesign.map((test) => (
            <li key={test}>{test}</li>
          ))}
        </ul>
        <h3>常见误区</h3>
        <ul>
          {handbook.pitfalls.map((pitfall) => (
            <li key={pitfall.signal}>{pitfall.signal}</li>
          ))}
        </ul>
        <h3>延伸追问</h3>
        {handbook.followUps.map((followUp) => (
          <article key={followUp.question}>
            <h4>{followUp.question}</h4>
            <p>{followUp.listenFor}</p>
          </article>
        ))}
      </details>
      <details>
        <summary>
          <MessagesSquare size={17} />
          示范对话 · 非本场记录
        </summary>
        <p className="muted">
          这些是编写的练习示例，用来展示追问方式，不是你的对话记录，也不会作为本场评分证据。
        </p>
        <div className="handbook-dialogues">
          {handbook.examples.map((example) => (
            <article key={example.id}>
              <span className="pill">{stageLabels[example.stage]}</span>
              <p className="muted">{example.situation}</p>
              <div>
                <span>候选人</span>
                <p>{example.candidate}</p>
              </div>
              <div>
                <span>面试官</span>
                <p>{example.interviewer}</p>
              </div>
              <small>{example.teachingNote}</small>
            </article>
          ))}
        </div>
      </details>
    </section>
  );
}
