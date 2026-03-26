export const COURSES = [
	'engenharia-computacao',
	'engenharia-producao',
	'engenharia-eletrica',
	'sistemas-informacao',
	'inteligencia-artificial'
] as const;

export type Course = (typeof COURSES)[number];

export const COURSE_LABELS: Record<Course, string> = {
	'engenharia-computacao': 'Eng. Computação',
	'engenharia-producao': 'Eng. Produção',
	'engenharia-eletrica': 'Eng. Elétrica',
	'sistemas-informacao': 'Sistemas de Informação',
	'inteligencia-artificial': 'Inteligência Artificial'
};
