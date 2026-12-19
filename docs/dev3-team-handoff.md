# CareerPath AI · مراجعة الكود وخمس مراحل للربط

انسخ المربع كاملًا للـ AI تبعك وحدّد رقم الـ DEV إذا مش معروف من المحادثة.

```text
راجع ملفات CareerPath AI المحلية وكمل دورك حسب المراحل تحت. اشتغل على فرعك المحلي. بدون fetch أو pull أو push أو PR. افحص الـ routes والـ controllers والـ React entry points قبل أي تعديل. إذا عندك شغل موجود بفرع محلي ثاني، افحصه وادمجه بخطتك بدل ما تعيد بناءه. حافظ على الـ schema والـ response shapes المشتركة، وخلّي القرارات المشتركة واضحة بالتعليقات عند نقاط الربط.

الوضع اللي تحققنا منه محليًا
- asem عند 3b45485 فيه DEV 1 Backend والـ schema المشتركة. الواجهة فيه فيها الصفحة الأساسية، ومجلدات الميزات placeholders.
- feature/instructor عند e49c128 فيه واجهة وBackend DEV 3. على نسخة تجريبية جمعت الفرعين نجحوا 15 اختبار Laravel و20 طلب Postman والـ lint والـ build. مسار الدفع والتقدّم والتصحيح داخل اختبار DEV 3 بيستخدم بيانات محلية تجريبية.
- نسخة Tarifi المحلية عند 2f56ec2 فيها DEV 4 Backend. نجحوا 105 اختبارات عليه منفصل، ودمجه مع DEV 1 وDEV 3 لسه بده حل التعارضات المذكورة تحت.
- DEV 2 وDEV 5 عندهم جداول وModels ونقاط ربط جاهزة للاستخدام. ما ظهر بالنسخ اللي فحصناها Marketplace/Stripe checkout أو Course Player/attempt write flow فعلي.

1. DEV 1 — Authentication وAdmin
 اربط الواجهات مع /api/auth/* و/api/user و/api/admin/* وLaravel Sanctum. Backend فيه التسجيل، تسجيل الدخول، الملف، موافقة المدرّب وCourse Moderation. اختبر التسجيل والتحقق من البريد والأدوار من الـ UI. DEV 3 يستخدم EnsureContentEmailIsVerified لأن User الحالي ما بيطبّق MustVerifyEmail. قبل توحيده اختبر إرسال البريد ومسارات verified. حافظ على أحداث CoursePublished وCourseUnpublished عند النشر والإيقاف والاسترجاع.

2. DEV 2 — Marketplace وStripe وRoadmap
 اربط الكتالوج بـ GET /api/instructor-content/courses والتفاصيل بـ GET /api/courses/{course}/preview. استخدم published catalog عند التوصية وبناء Roadmap، مع نتائج DEV 4. الـ Stripe SDK وجداول orders وorder_items وenrollments موجودة، ومسار Checkout والـ webhook والواجهات بدها تنفيذ أو الربط مع شغلك الموجود محليًا. للدورة المجانية أنشئ Enrollment بدون order item. للدورة المدفوعة فعّل Enrollment المرتبط بالـ order item فقط بعد webhook متحقق منه. اختبر pending وpaid وrevoked، وتأكد إن success page ما بتفتح المحتوى.

3. DEV 3 — Instructor وCourse Management
 شغّل /instructor من feature/instructor. راجع backend/routes/instructor.php وdocs/instructor-integration.md. اختبر المدرّب المعتمد من DEV 1 وهو بجهّز دورة ودرس واختبار وبنشرهم، وتأكد إن DEV 2 بشوف الدورة المنشورة وإن DEV 5 بيوصل المحتوى حسب Enrollment. النشر الحالي مباشر، والـ Admin بقدر يوقف الدورة ويرجّعها. اختبار AI Quiz Generator محليًا استخدم Gemini mock، فجرّب مفتاحك المحلي إذا كان متاحًا.

4. DEV 4 — Career Goal وSkill Gap وMock Interview
 Backend موجود بنسخة Tarifi، والـ UI والربط مع الفريق بدهم شغل. بالدمج نسّق backend/routes/api.php وbackend/.env.example وbackend/app/Services/AI/GeminiService.php. حافظ على تحميل career.php وmock-interview.php مع auth وinstructor routes. خلّي generateStructuredJson(prompt, schema) لـ DEV 3 منفصل عن استدعاءات DEV 4 للمرفقات، ونسّق generateJson المستخدم في DEV 1. حاليًا Skill Gap يقارن مهارات الـ CV فقط. اربطه بنتائج Placement من DEV 5، وسجّل المهارة اللي ما إلها دليل كـ unverified. سلّم البيانات المتفق عليها لـ DEV 2 حتى يبني Roadmap من الكتالوج المنشور.

5. DEV 5 — Course Player وQuiz Attempts ثم الاختبار المشترك
 اربط Student Dashboard وCourse Player مع GET /api/learning/courses/{course}/curriculum وGET /api/learning/courses/{course}/lessons/{lesson}. استخدم eligibleEnrollment() قبل كتابة lesson_progress. لمسار Start Quiz احفظ snapshotForAttempt() في quiz_attempts.question_snapshot بنفس transaction إنشاء المحاولة، وارجع forStudent() فقط. احسب نتائج الاختبار من النسخة المحفوظة واكتب التقدّم والنتائج، وابعت مهارات Placement لـ DEV 4. اربط Roadmap Progress مع DEV 2.
 اختبار الاستلام للفريق: مدرّب معتمد ينشر دورة واختبار، الطالب بشوف الدورة في Marketplace، يعمل Enrollment، يفتح درس ويقدّم اختبار، والمدرّب بشوف النتيجة. جرّب دورة مجانية ودورة مدفوعة بـ Stripe test mode، ومنع الوصول قبل الدفع أو بعد الإلغاء، وتأكد إن Start Quiz ما فيه correct_answer أو grading_criteria أو explanation.

بعد مرحلتك اذكر الملفات اللي فحصتها أو عدّلتها، شو اشتغل فعليًا end-to-end، وشو اختبرته ببيانات تجريبية، وشو باقي على DEV ثاني. لا تعتبر وجود Model أو Route أو mock دليل إن المسار كامل.
```
