import { expect, test } from 'vitest';
import { homeJsonLd, projectJsonLd } from '@/lib/structured-data';
import { profile } from '@/data/profile';

const graph = homeJsonLd(profile, 'https://xzanderbr.github.io/');
const person = graph['@graph'].find((n) => n['@type'] === 'Person')!;

test('describes the person from the profile data', () => {
  expect(graph['@context']).toBe('https://schema.org');
  expect(person).toMatchObject({
    name: 'Zander Barajas',
    url: 'https://xzanderbr.github.io/',
    jobTitle: 'Software Engineer',
    worksFor: { '@type': 'Organization', name: 'Envision Engineering' },
    alumniOf: { '@type': 'CollegeOrUniversity', name: 'San Diego State University' },
    sameAs: ['https://github.com/xZanderBR', 'https://www.linkedin.com/in/xzanderbr'],
  });
});

test('includes the website and never contact details', () => {
  expect(graph['@graph'].some((n) => n['@type'] === 'WebSite')).toBe(true);
  const json = JSON.stringify(graph);
  expect(json).not.toMatch(/email|telephone|@[a-z]+\.[a-z]/i);
});

test('describes a case study as a work by the same person', () => {
  const work = projectJsonLd(
    { title: 'Aztec List', description: 'A student marketplace.', stack: ['FastAPI', 'Next.js'] },
    'https://xzanderbr.github.io/work/aztec-list/',
    'https://xzanderbr.github.io/',
  );
  expect(work).toMatchObject({
    '@context': 'https://schema.org',
    '@type': 'CreativeWork',
    name: 'Aztec List',
    description: 'A student marketplace.',
    url: 'https://xzanderbr.github.io/work/aztec-list/',
    keywords: 'FastAPI, Next.js',
    author: { '@id': 'https://xzanderbr.github.io/#person' },
  });
});
