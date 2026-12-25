### استقلال از Platform

Nest یک Framework مستقل از Platform است. می‌توانید **بخش‌های منطقی قابل‌استفادهٔ مجدد** توسعه دهید و آن‌ها را در انواع مختلف برنامه‌ها به کار ببرید. برای نمونه، بیشتر Componentها را می‌توان بدون تغییر روی HTTP Server Frameworkهای زیربنایی مختلف (مانند Express و Fastify) و حتی در _انواع_ مختلف برنامه‌ها (مانند HTTP Serverها، Microserviceهایی با لایه‌های Transport متفاوت و WebSockets) دوباره به کار برد.

#### یک بار بسازید، همه‌جا استفاده کنید

بخش **Overview** مستندات عمدتاً تکنیک‌های کدنویسی را با استفاده از HTTP Server Frameworkها نشان می‌دهد (برای نمونه، برنامه‌هایی که REST API ارائه می‌دهند یا یک برنامهٔ Server-side Rendered به سبک MVC). با این حال، تمام این اجزای سازنده را می‌توان روی لایه‌های Transport متفاوت ([Microserviceها](/microservices/basics) یا [WebSockets](/websockets/gateways)) نیز به کار برد.

Nest همچنین دارای یک Module اختصاصی [GraphQL](/graphql/quick-start) است. می‌توانید از GraphQL و REST API به‌جای یکدیگر به‌عنوان لایهٔ API خود استفاده کنید.

علاوه بر این، قابلیت [Application Context](/standalone-applications) به شما امکان می‌دهد هر نوع برنامهٔ Node.js را، از جمله Cron Jobها و برنامه‌های CLI، بر پایهٔ Nest بسازید.

هدف Nest این است که به یک Platform کامل برای برنامه‌های Node.js تبدیل شود و سطح بالاتری از Modularity و قابلیت استفادهٔ مجدد را برای برنامه‌های شما فراهم کند. یک بار بسازید، همه‌جا استفاده کنید.
