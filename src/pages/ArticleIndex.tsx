import { articles } from '../data/articles';
import { ARTICLE_GROUPS } from '../data/articleGroups';
import { CATEGORY_LABEL } from '../data/types';
import { articlesOverviewSvg } from '../data/figures-data';
import { ARTICLE_ICON, iconSvg } from '../data/icons';
import { href } from '../lib/router';

function Icon({ slug, size }: { slug: string; size: number }) {
  const name = ARTICLE_ICON[slug];
  if (!name) return null;
  return <span className="icon" aria-hidden="true" dangerouslySetInnerHTML={{ __html: iconSvg(name, size) }} />;
}

// 記事一覧：まず年の軸で全体を見せ、まとまりごとに代表の1本を大きく、残りは小さな札で並べる（2026-12-02。exemplars/regional-top.md の3）
export default function ArticleIndex() {
  const grouped = new Set(ARTICLE_GROUPS.flatMap((g) => g.slugs));
  const groups = [
    ...ARTICLE_GROUPS.map((g) => ({ ...g, items: g.slugs.map((s) => articles.find((a) => a.slug === s)).filter((a) => a !== undefined) })),
    { title: 'そのほか', lead: '', slugs: [], items: articles.filter((a) => !grouped.has(a.slug)) },
  ].filter((g) => g.items.length);
  return (
    <>
      <h1 className="content-h1">記事一覧</h1>
      <p className="article-index__intro">15本の記事は、1322年から2026年までのどこかを扱っています。まず年の軸で全体を見て、気になるまとまりから読めます。</p>
      <div dangerouslySetInnerHTML={{ __html: articlesOverviewSvg() }} />
      {groups.map((g) => {
        const [lead, ...rest] = g.items;
        return (
          <section key={g.title} className="article-index__group">
            <h2>{g.title}</h2>
            {g.lead && <p className="article-index__lead">{g.lead}</p>}
            <a className="article-index__main" href={href(`/articles/${lead.slug}/`)}>
              <span className="article-index__icon"><Icon slug={lead.slug} size={26} /></span>
              <span className="article-index__body">
                <span className="article-index__zone">{CATEGORY_LABEL[lead.category]}</span>
                <span className="article-index__title">{lead.title}</span>
                <span className="article-index__dek">{lead.dek}</span>
              </span>
            </a>
            {rest.length > 0 && (
              <ul className="article-index__tags">
                {rest.map((a) => (
                  <li key={a.slug}>
                    <a href={href(`/articles/${a.slug}/`)}>
                      <Icon slug={a.slug} size={16} />
                      <span>{a.title}</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </>
  );
}
