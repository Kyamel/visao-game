/**
 * Swagger UI, served as a page.
 *
 * The assets come from a CDN, which is why this is the one response with a
 * relaxed CSP. It is documentation, it holds no data, and it is the standard
 * trade every OpenAPI viewer makes.
 */
const html = `<!doctype html>
<html lang="pt-BR">
	<head>
		<meta charset="utf-8" />
		<meta name="viewport" content="width=device-width, initial-scale=1" />
		<meta name="robots" content="noindex" />
		<title>Visão Júnior Challenge API</title>
		<link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css" />
	</head>
	<body>
		<div id="swagger"></div>
		<script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js" crossorigin></script>
		<script>
			window.onload = () => {
				window.SwaggerUIBundle({ url: '/api/openapi.json', dom_id: '#swagger' });
			};
		</script>
	</body>
</html>`;

export function swaggerUiResponse() {
	return new Response(html, {
		headers: {
			'content-type': 'text/html; charset=utf-8',
			'cache-control': 'no-store'
		}
	});
}
