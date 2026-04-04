export const COURSES = [
	'engenharia-computacao',
	'engenharia-producao',
	'engenharia-eletrica',
	'sistemas-informacao',
	'inteligencia-artificial',
	'nenhum'
] as const;

export type Course = (typeof COURSES)[number];

export const COURSE_LABELS: Record<Course, string> = {
	nenhum: 'Nenhum',
	'engenharia-computacao': 'Eng. Computação',
	'engenharia-producao': 'Eng. Produção',
	'engenharia-eletrica': 'Eng. Elétrica',
	'sistemas-informacao': 'Sistemas de Informação',
	'inteligencia-artificial': 'Inteligência Artificial'
};
