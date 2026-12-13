import React from "react";
import { ArrowUpRight } from "lucide-react";

export default function GenerationTools({ tools }) {
  if (!tools?.length) return null;
  return (
    <section className="generation-tools" aria-label="生成・制作ツール">
      <h3>生成・制作ツール</h3>
      <dl>
        {tools.map(({ name, role, url }) => (
          <div key={name}>
            <dt>
              {url ? (
                <a href={url} target="_blank" rel="noopener noreferrer">
                  {name}<ArrowUpRight aria-hidden="true" size={14} />
                </a>
              ) : name}
            </dt>
            {role && <dd>{role}</dd>}
          </div>
        ))}
      </dl>
    </section>
  );
}
