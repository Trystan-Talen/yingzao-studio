/** Copy for the SaaS operator console, sign-up verification, curated tools and recreation. */
export const PLATFORM_SAAS_TRANSLATIONS: Readonly<
  Record<string, Readonly<{ en: string; ar: string }>>
> = {
  'AI 帮写只根据文字需求生成，不读取所选素材的画面内容。': {
    en: 'AI Writer works from your text request only; it does not read the content of selected images.',
    ar: 'يعمل مساعد الكتابة على طلبك النصي فقط، ولا يقرأ محتوى الصور المحددة.',
  },
  'API Key（接口密钥）': { en: 'API key', ar: 'مفتاح الواجهة البرمجية' },
  'Dify（创作策划）': { en: 'Dify (creative planning)', ar: 'Dify (تخطيط إبداعي)' },
  'HTTP（接口）状态码': { en: 'HTTP status code', ar: 'رمز حالة HTTP' },
  'Seedance（视频生成）': { en: 'Seedance (video generation)', ar: 'Seedance (توليد الفيديو)' },
  'TikHub（视频链接解析）': {
    en: 'TikHub (video link parsing)',
    ar: 'TikHub (تحليل روابط الفيديو)',
  },
  '一次生成多种配色，制作多色 SKU 展示': {
    en: 'Generate several colorways at once for multi-color SKU displays',
    ar: 'أنشئ عدة ألوان دفعة واحدة لعرض المنتجات متعددة الألوان',
  },
  '一键生成纯白底商品图，或导出透明底素材': {
    en: 'Create a pure-white product shot in one click, or export a transparent cutout',
    ar: 'أنشئ صورة منتج بخلفية بيضاء بنقرة واحدة، أو صدّر قصاصة شفافة',
  },
  '上传一张参考图片或一段参考视频，用作复刻对象。': {
    en: 'Upload one reference image or video to recreate.',
    ar: 'ارفع صورة أو فيديو مرجعيًا واحدًا لإعادة إنشائه.',
  },
  '上传服装图（平铺、人台或上身均可）。请使用已获授权的人物素材，生成后请检查服装细节。': {
    en: 'Upload the garment (flat lay, mannequin or worn). Use only authorized model images and check garment details after generation.',
    ar: 'ارفع صورة الملابس (مسطحة أو على مانيكان أو مرتداة). استخدم صور عارضين مصرّح بها فقط وتحقق من تفاصيل الملابس بعد التوليد.',
  },
  上游任务编号: { en: 'Upstream task ID', ar: 'معرّف المهمة لدى المزوّد' },
  上游请求编号: { en: 'Upstream request ID', ar: 'معرّف الطلب لدى المزوّد' },
  '上游返回元数据（已脱敏）': {
    en: 'Upstream response metadata (redacted)',
    ar: 'بيانات استجابة المزوّد الوصفية (منقّحة)',
  },
  下次核查: { en: 'Next check', ar: 'الفحص التالي' },
  个人空间积分: { en: 'Personal workspace credits', ar: 'أرصدة المساحة الشخصية' },
  个模型: { en: 'models', ar: 'نماذج' },
  仅保存配置: { en: 'Save settings only', ar: 'حفظ الإعدادات فقط' },
  '仅保留状态、请求编号、错误及用量等脱敏元数据，不保存接口密钥、请求素材或生成文件内容。历史任务未采集的响应不会补造。':
    {
      en: 'Only redacted metadata such as status, request IDs, errors and usage is kept; API keys, request media and generated files are never stored. Responses that were not captured for older tasks are not reconstructed.',
      ar: 'تُحفظ فقط بيانات وصفية منقّحة مثل الحالة ومعرّفات الطلبات والأخطاء والاستخدام؛ لا تُحفظ مفاتيح الواجهة أو وسائط الطلب أو الملفات المولّدة. لا تُعاد صياغة الاستجابات غير المسجلة للمهام القديمة.',
    },
  从产品库带入: { en: 'Import from product library', ar: 'استيراد من مكتبة المنتجات' },
  从参考作品到自己的创作: {
    en: 'From a reference to your own creation',
    ar: 'من عمل مرجعي إلى إبداعك الخاص',
  },
  '从目录选择或手动填写服务商提供的准确标识。': {
    en: 'Pick from the catalog or enter the exact model ID from your provider.',
    ar: 'اختر من القائمة أو أدخل معرّف النموذج الدقيق من مزوّدك.',
  },
  '任务和原件会保留；调整需求后可再次分析并生成。': {
    en: 'Tasks and originals are kept; adjust the request to analyze and generate again.',
    ar: 'تُحفظ المهام والملفات الأصلية؛ عدّل الطلب للتحليل والتوليد مجددًا.',
  },
  任务执行记录: { en: 'Task execution record', ar: 'سجل تنفيذ المهمة' },
  任务数: { en: 'Tasks', ar: 'المهام' },
  任务监控: { en: 'Task monitor', ar: 'مراقبة المهام' },
  '任务阶段记录（最近100条）': {
    en: 'Task stage history (latest 100)',
    ar: 'سجل مراحل المهمة (آخر 100)',
  },
  '例如：清晨木桌、窗边自然光、浅绿植物点缀。也可只上传场景参考图。': {
    en: 'For example: a wooden table at dawn, natural window light, a touch of green plants. You can also upload only a scene reference.',
    ar: 'مثال: طاولة خشبية عند الفجر، ضوء نافذة طبيعي، لمسة من النباتات الخضراء. يمكنك أيضًا رفع مرجع للمشهد فقط.',
  },
  '保存与刷新目录不会提交生成任务。实际模型费用由服务商收取。': {
    en: 'Saving and refreshing the catalog never submits a generation task. Model usage is billed by the provider.',
    ar: 'الحفظ وتحديث القائمة لا يُرسلان أي مهمة توليد. يحاسب المزوّد على استخدام النموذج.',
  },
  保存并刷新模型: { en: 'Save and refresh models', ar: 'حفظ وتحديث النماذج' },
  '保存当前用途的首选及备用资源配置。': {
    en: 'Save the primary and fallback resources for this purpose.',
    ar: 'احفظ الموارد الأساسية والاحتياطية لهذا الغرض.',
  },
  保存时移除此密钥: { en: 'Remove this key on save', ar: 'إزالة هذا المفتاح عند الحفظ' },
  '保留商品本身，换到新的展示场景': {
    en: 'Keep the product and move it into a new scene',
    ar: 'احتفظ بالمنتج وانقله إلى مشهد جديد',
  },
  '停用后该账户立即退出登录，API 密钥同时失效；数据与积分保留。': {
    en: 'The account is signed out immediately and its API keys stop working; data and credits are kept.',
    ar: 'يُسجَّل خروج الحساب فورًا وتتوقف مفاتيح الواجهة الخاصة به؛ تُحفظ البيانات والأرصدة.',
  },
  停用账户: { en: 'Disable account', ar: 'تعطيل الحساب' },
  '先保存首选资源，再添加备用资源。': {
    en: 'Save the primary resource before adding fallbacks.',
    ar: 'احفظ المورد الأساسي قبل إضافة موارد احتياطية.',
  },
  '先分析并确认方案，再生成你的图片或视频。': {
    en: 'Analyze and confirm the plan first, then generate your image or video.',
    ar: 'حلّل الخطة وأكدها أولًا، ثم أنشئ صورتك أو الفيديو.',
  },
  '写下需求、添加商品图，几分钟得到成品。': {
    en: 'Describe what you need, add product photos, and get finished results in minutes.',
    ar: 'صف ما تحتاجه وأضف صور المنتج واحصل على نتائج جاهزة خلال دقائق.',
  },
  准备素材并分析: { en: 'Prepare and analyze', ar: 'التحضير والتحليل' },
  '分别连接文本、图片和视频服务，可使用同一中转站，也可独立配置。': {
    en: 'Connect text, image and video services separately; they can share one gateway or be configured independently.',
    ar: 'اربط خدمات النص والصور والفيديو كلٌّ على حدة؛ يمكن أن تشترك في بوابة واحدة أو تُضبط بشكل مستقل.',
  },
  '分析构图、光线与节奏，保留自己的产品或人物，再确认方案生成。': {
    en: 'Analyze composition, lighting and pacing, keep your own product or person, then confirm the plan to generate.',
    ar: 'حلّل التكوين والإضاءة والإيقاع، واحتفظ بمنتجك أو شخصك، ثم أكّد الخطة للتوليد.',
  },
  '创作时直接使用平台模型，按积分计费，无需自行配置。': {
    en: 'Creations use the platform models and are billed in credits; nothing to configure.',
    ar: 'تستخدم الإبداعات نماذج المنصة وتُحتسب بالأرصدة؛ لا حاجة لأي إعداد.',
  },
  创作需求检查: { en: 'Creative request check', ar: 'فحص الطلب الإبداعي' },
  创意智能体: { en: 'Creative agent', ar: 'وكيل إبداعي' },
  刷新日志: { en: 'Refresh logs', ar: 'تحديث السجلات' },
  刷新目录: { en: 'Refresh catalog', ar: 'تحديث القائمة' },
  前往平台后台: { en: 'Open platform console', ar: 'فتح لوحة المنصة' },
  动作: { en: 'Action', ar: 'الإجراء' },
  原因: { en: 'Reason', ar: 'السبب' },
  原生创作编排: { en: 'Native creative orchestration', ar: 'تنسيق إبداعي أصلي' },
  '去创作 ↗': { en: 'Start creating ↗', ar: 'ابدأ الإبداع ↗' },
  参考作品: { en: 'Reference work', ar: 'العمل المرجعي' },
  '参考作品只提供构图、光线或运镜；主体图片提供需要保留的商品或人物外观。两者请分别添加。': {
    en: 'The reference provides only composition, lighting or camera motion; subject images provide the product or person to keep. Add them separately.',
    ar: 'يوفّر المرجع التكوين أو الإضاءة أو حركة الكاميرا فقط؛ وتوفّر صور العنصر المنتج أو الشخص المراد الحفاظ عليه. أضفهما بشكل منفصل.',
  },
  参考作品来源: { en: 'Reference source', ar: 'مصدر المرجع' },
  发放积分: { en: 'Grant credits', ar: 'منح أرصدة' },
  只有平台管理员可以访问后台: {
    en: 'Only platform administrators can open the console',
    ar: 'يمكن لمسؤولي المنصة فقط فتح اللوحة',
  },
  '向外延展画面，适配主图、横幅、竖版等画幅': {
    en: 'Extend the canvas outward to fit main images, banners or vertical formats',
    ar: 'وسّع الصورة إلى الخارج لتناسب الصور الرئيسية واللافتات والتنسيقات العمودية',
  },
  '商品图、海报与短视频，从一句话开始，由智能体规划、生成并持续迭代。': {
    en: 'Product images, posters and short videos start from one sentence; the agent plans, generates and keeps iterating.',
    ar: 'تبدأ صور المنتجات والملصقات والفيديوهات القصيرة بجملة واحدة؛ يخطط الوكيل ويولّد ويواصل التحسين.',
  },
  '填写与服务地址同一站点的完整目录地址；不提供目录时可手动填写模型。': {
    en: 'Enter the full catalog URL on the same site as the service URL; without a catalog, enter the model manually.',
    ar: 'أدخل عنوان القائمة الكامل على نفس موقع عنوان الخدمة؛ دون قائمة، أدخل النموذج يدويًا.',
  },
  填写服务商提供的密钥: { en: 'Enter the key from your provider', ar: 'أدخل المفتاح من مزوّدك' },
  '备用 {index}': { en: 'Fallback {index}', ar: 'احتياطي {index}' },
  复刻创作工作区: { en: 'Recreation workspace', ar: 'مساحة إعادة الإنشاء' },
  复刻流程: { en: 'Recreation steps', ar: 'خطوات إعادة الإنشاء' },
  复刻结果: { en: 'Recreation result', ar: 'نتيجة إعادة الإنشاء' },
  复刻结果会显示在这里: {
    en: 'Recreation results appear here',
    ar: 'تظهر نتائج إعادة الإنشاء هنا',
  },
  实际模型: { en: 'Actual model', ar: 'النموذج الفعلي' },
  '密钥加密保存在服务端，保存后不回显。': {
    en: 'Keys are encrypted on the server and never shown after saving.',
    ar: 'تُشفَّر المفاتيح على الخادم ولا تُعرض بعد الحفظ.',
  },
  '尚无调用记录。未领取的任务尚未请求上游；早于日志功能的任务可能没有历史调用详情。': {
    en: 'No calls yet. Unclaimed tasks have not contacted the provider; tasks created before logging may have no call history.',
    ar: 'لا توجد استدعاءات بعد. المهام غير المستلمة لم تتصل بالمزوّد؛ وقد لا يكون للمهام الأقدم من السجل تاريخ استدعاءات.',
  },
  尚未保存: { en: 'Not saved yet', ar: 'لم يُحفظ بعد' },
  已保存密钥: { en: 'Key saved', ar: 'تم حفظ المفتاح' },
  '已保存的上游任务元数据（已脱敏）': {
    en: 'Saved upstream task metadata (redacted)',
    ar: 'بيانات المهمة المحفوظة لدى المزوّد (منقّحة)',
  },
  '已赠送 {credits} 试用积分，现在就可以开始创作。': {
    en: '{credits} trial credits have been added. You can start creating now.',
    ar: 'أُضيف {credits} رصيدًا تجريبيًا. يمكنك البدء بالإبداع الآن.',
  },
  常用商品可以先存入: {
    en: 'Save frequently used products in the',
    ar: 'احفظ المنتجات المتكررة في',
  },
  平台后台: { en: 'Platform console', ar: 'لوحة المنصة' },
  '平台文本模型暂未开放，思考模式不可用': {
    en: 'The platform text model is not available yet, so thinking mode is unavailable',
    ar: 'نموذج النص الخاص بالمنصة غير متاح بعد، لذا وضع التفكير غير متاح',
  },
  平台模型: { en: 'Platform model', ar: 'نموذج المنصة' },
  平台管理员: { en: 'Platform administrator', ar: 'مسؤول المنصة' },
  开始一次创作: { en: 'Start a creation', ar: 'ابدأ إبداعًا' },
  当前阶段: { en: 'Current stage', ar: 'المرحلة الحالية' },
  '思考模式暂不可用，已为你改为直接生成。': {
    en: 'Thinking mode is unavailable, so we switched you to direct generation.',
    ar: 'وضع التفكير غير متاح، لذا انتقلنا بك إلى التوليد المباشر.',
  },
  '恢复后该账户可以重新登录。': {
    en: 'The account can sign in again after it is restored.',
    ar: 'يمكن للحساب تسجيل الدخول مجددًا بعد استعادته.',
  },
  恢复失败次数: { en: 'Recovery failures', ar: 'حالات فشل الاسترداد' },
  恢复账户: { en: 'Restore account', ar: 'استعادة الحساب' },
  '成作品。': { en: 'into finished work.', ar: 'إلى أعمال جاهزة.' },
  执行器领取次数: { en: 'Worker claims', ar: 'عدد مرات الاستلام' },
  执行日志: { en: 'Execution logs', ar: 'سجلات التنفيذ' },
  执行租约: { en: 'Execution lease', ar: 'عقد التنفيذ' },
  执行路径: { en: 'Execution path', ar: 'مسار التنفيذ' },
  '把图中文字翻译成目标市场语言，保留原有版式': {
    en: 'Translate text in the image for your target market and keep the layout',
    ar: 'ترجم النص في الصورة لسوقك المستهدف مع الحفاظ على التخطيط',
  },
  '把服装穿到指定模特或 AI 模特身上': {
    en: 'Dress a chosen model or an AI model in the garment',
    ar: 'ألبس الملابس لعارض محدد أو عارض بالذكاء الاصطناعي',
  },
  '抠图 / 白底图': { en: 'Cutout / white background', ar: 'قص الخلفية / خلفية بيضاء' },
  '抠图、消除、换背景、扩图、放大、换色、翻译、换装，常用修图一步完成。': {
    en: 'Cutout, erase, new scene, extend, upscale, recolor, translate and try-on: everyday retouching in one step.',
    ar: 'القص والمسح وتغيير المشهد والتوسيع والتكبير وتغيير اللون والترجمة والتجربة: تعديلات يومية بخطوة واحدة.',
  },
  按邮箱或名称搜索: { en: 'Search by email or name', ar: 'ابحث بالبريد أو الاسم' },
  '换背景 / 场景': { en: 'New background / scene', ar: 'خلفية / مشهد جديد' },
  接口协议: { en: 'API protocol', ar: 'بروتوكول الواجهة' },
  接口资源: { en: 'API resources', ar: 'موارد الواجهة' },
  搜索用户: { en: 'Search users', ar: 'البحث عن المستخدمين' },
  操作人: { en: 'Operator', ar: 'المنفّذ' },
  操作记录: { en: 'Audit log', ar: 'سجل العمليات' },
  '放入素材或生成结果，也可以用上方工具栏添加文字和形状': {
    en: 'Add assets or results, or use the toolbar above to add text and shapes',
    ar: 'أضف وسائط أو نتائج، أو استخدم شريط الأدوات أعلاه لإضافة نصوص وأشكال',
  },
  '放大 2 倍或 4 倍，并修复模糊与压缩痕迹': {
    en: 'Upscale 2× or 4× and repair blur and compression artifacts',
    ar: 'كبّر الصورة مرتين أو أربع مرات وأصلح التشويش وآثار الضغط',
  },
  新场景描述: { en: 'New scene description', ar: 'وصف المشهد الجديد' },
  智能扩图: { en: 'Smart extend', ar: 'توسيع ذكي' },
  暂无任务: { en: 'No tasks', ar: 'لا توجد مهام' },
  暂无描述: { en: 'No description', ar: 'لا يوجد وصف' },
  暂无操作记录: { en: 'No audit records', ar: 'لا توجد سجلات عمليات' },
  '暂无模型目录，可先手动填写模型标识并保存。': {
    en: 'No model catalog yet; you can enter a model ID manually and save.',
    ar: 'لا توجد قائمة نماذج بعد؛ يمكنك إدخال معرّف النموذج يدويًا والحفظ.',
  },
  暂未开放: { en: 'Not available yet', ar: 'غير متاح بعد' },
  更新于: { en: 'Updated', ar: 'آخر تحديث' },
  最近活跃: { en: 'Last active', ar: 'آخر نشاط' },
  最近的复刻任务: { en: 'Recent recreations', ar: 'عمليات إعادة الإنشاء الأخيرة' },
  '有效期（天，可留空表示长期有效）': {
    en: 'Validity (days, leave empty for no expiry)',
    ar: 'الصلاحية (أيام، اتركها فارغة لعدم الانتهاء)',
  },
  服务地址: { en: 'Service URL', ar: 'عنوان الخدمة' },
  服务调用: { en: 'Service calls', ar: 'استدعاءات الخدمة' },
  未取得: { en: 'Not obtained', ar: 'لم يُحصل عليه' },
  未验证邮箱: { en: 'Unverified email', ar: 'بريد غير مُتحقق منه' },
  本次采用的默认建议: {
    en: 'Defaults applied this time',
    ar: 'الإعدادات الافتراضية المطبقة هذه المرة',
  },
  条目编号: { en: 'Item ID', ar: 'معرّف العنصر' },
  概览: { en: 'Overview', ar: 'نظرة عامة' },
  模型服务: { en: 'Model services', ar: 'خدمات النماذج' },
  '默认先检查文字，无文字时返回原图且不扣积分。识别有遗漏时可强制翻译，按正常任务结算。提交前仍需具备报价所需积分。':
    {
      en: 'Text is checked first; images without text are returned unchanged at no charge. If text was missed, you can force translation, billed as a normal task. You still need enough credits for the quote to submit.',
      ar: 'يُفحص النص أولًا؛ تُعاد الصور التي لا تحتوي على نص كما هي دون خصم. إذا فات اكتشاف نص يمكنك فرض الترجمة، وتُحتسب كمهمة عادية. لا يزال الإرسال يتطلب رصيدًا كافيًا لعرض السعر.',
    },
  模型服务由平台统一提供: {
    en: 'Models are provided by the platform',
    ar: 'تُوفّر المنصة النماذج',
  },
  '模型服务由平台统一配置。某项能力暂未开放时，API 会明确返回不可用，不会生成虚拟结果。': {
    en: 'Model services are configured by the platform. When a capability is unavailable, the API says so clearly and never returns placeholder results.',
    ar: 'تضبط المنصة خدمات النماذج. عندما تكون قدرة ما غير متاحة، تُبلغ الواجهة بذلك بوضوح ولا تُعيد نتائج وهمية.',
  },
  模型标识: { en: 'Model ID', ar: 'معرّف النموذج' },
  模型用途: { en: 'Model purpose', ar: 'غرض النموذج' },
  模型目录: { en: 'Model catalog', ar: 'قائمة النماذج' },
  '模型目录地址（可选）': {
    en: 'Model catalog URL (optional)',
    ar: 'عنوان قائمة النماذج (اختياري)',
  },
  '模型配置不完整，请刷新页面。': {
    en: 'Model settings are incomplete. Please refresh the page.',
    ar: 'إعدادات النموذج غير مكتملة. يرجى تحديث الصفحة.',
  },
  '模型配置已保存。': { en: 'Model settings saved.', ar: 'تم حفظ إعدادات النموذج.' },
  模特换装: { en: 'Virtual try-on', ar: 'التجربة الافتراضية' },
  '正在读取…': { en: 'Loading…', ar: 'جارٍ التحميل…' },
  '正在读取任务日志…': { en: 'Loading task logs…', ar: 'جارٍ تحميل سجلات المهمة…' },
  '正在读取复刻草稿…': { en: 'Loading recreation draft…', ar: 'جارٍ تحميل مسودة إعادة الإنشاء…' },
  正常: { en: 'Active', ar: 'نشط' },
  '此任务不属于参考复刻，请到对应创作页面查看。': {
    en: 'This task is not a recreation. Open it from its own creation page.',
    ar: 'هذه المهمة ليست إعادة إنشاء. افتحها من صفحة الإبداع الخاصة بها.',
  },
  没有找到用户: { en: 'No users found', ar: 'لم يُعثر على مستخدمين' },
  '注册并验证邮箱后，赠送 {credits} 积分试用。': {
    en: 'Sign up and verify your email to get {credits} trial credits.',
    ar: 'سجّل وتحقق من بريدك للحصول على {credits} رصيدًا تجريبيًا.',
  },
  注册用户: { en: 'Registered users', ar: 'المستخدمون المسجلون' },
  '涂抹区域即可消除杂物，或描述想要的新内容；未涂抹处保持原样': {
    en: 'Paint over clutter to erase it, or describe new content; unpainted areas stay unchanged',
    ar: 'لوّن فوق العناصر غير المرغوبة لمسحها، أو صف محتوى جديدًا؛ تبقى المناطق غير الملوّنة كما هي',
  },
  '涂抹需要处理的区域：不写说明即消除，写了说明则按说明重绘。未涂抹的区域保持原图像素不变。': {
    en: 'Paint the area to change: with no instruction it is erased; with an instruction it is redrawn. Unpainted pixels stay exactly as in the original.',
    ar: 'لوّن المنطقة المراد تغييرها: بدون تعليمات تُمسح، ومع التعليمات يُعاد رسمها. تبقى البكسلات غير الملوّنة كما في الأصل تمامًا.',
  },
  消除与局部重绘: { en: 'Erase and inpaint', ar: 'المسح وإعادة الرسم الجزئي' },
  添加备用资源: { en: 'Add fallback resource', ar: 'إضافة مورد احتياطي' },
  '演示空间：生成结果是标注“演示样例”的本机示例，用于体验完整流程，不调用真实模型。': {
    en: 'Demo workspace: results are labelled local samples (“demo sample”) to show the full flow; no real model is called.',
    ar: 'مساحة تجريبية: النتائج عينات محلية موسومة («عينة تجريبية») لعرض المسار الكامل؛ لا يُستدعى أي نموذج حقيقي.',
  },
  爆款复刻: { en: 'Hit recreation', ar: 'إعادة إنشاء الأعمال الرائجة' },
  '现在可以开始创作了。': { en: 'You can start creating now.', ar: 'يمكنك البدء بالإبداع الآن.' },
  '用户 / 空间': { en: 'User / workspace', ar: 'المستخدم / المساحة' },
  用户与积分: { en: 'Users & credits', ar: 'المستخدمون والأرصدة' },
  画布还是空的: { en: 'The canvas is empty', ar: 'اللوحة فارغة' },
  留空保留已保存密钥: {
    en: 'Leave empty to keep the saved key',
    ar: 'اتركه فارغًا للاحتفاظ بالمفتاح المحفوظ',
  },
  '留空表示消除涂抹区域；填写则描述该区域要变成什么。': {
    en: 'Leave empty to erase the painted area; otherwise describe what it should become.',
    ar: 'اتركه فارغًا لمسح المنطقة الملوّنة؛ وإلا فصف ما يجب أن تصبح عليه.',
  },
  '目录仅列出服务商返回的模型；是否支持当前用途与生成效果需实际验证。': {
    en: 'The catalog lists only models returned by the provider; support for this purpose and output quality need real testing.',
    ar: 'تعرض القائمة النماذج التي يعيدها المزوّد فقط؛ ويلزم اختبار فعلي للتأكد من دعم هذا الغرض وجودة النتائج.',
  },
  '目标模特图（可选，不选则使用 AI 模特）': {
    en: 'Target model photo (optional; an AI model is used if empty)',
    ar: 'صورة العارض المستهدف (اختيارية؛ يُستخدم عارض ذكاء اصطناعي إن تُركت فارغة)',
  },
  目标画幅: { en: 'Target aspect ratio', ar: 'نسبة العرض المستهدفة' },
  确认停用: { en: 'Confirm disable', ar: 'تأكيد التعطيل' },
  确认发放: { en: 'Confirm grant', ar: 'تأكيد المنح' },
  '积分已发放到该用户的个人空间。': {
    en: "Credits were added to the user's personal workspace.",
    ar: 'أُضيفت الأرصدة إلى المساحة الشخصية للمستخدم.',
  },
  积分数量: { en: 'Credits', ar: 'عدد الأرصدة' },
  移除备用资源: { en: 'Remove fallback resource', ar: 'إزالة المورد الاحتياطي' },
  空间与账户: { en: 'Workspace & account', ar: 'المساحة والحساب' },
  空间内待核对条目: {
    en: 'Items awaiting review in this workspace',
    ar: 'عناصر بانتظار المراجعة في هذه المساحة',
  },
  '管理个人资料、偏好与创作记忆。': {
    en: 'Manage your profile, preferences and creative memory.',
    ar: 'أدر ملفك الشخصي وتفضيلاتك وذاكرتك الإبداعية.',
  },
  管理员任务日志: { en: 'Admin task logs', ar: 'سجلات المهام للمسؤول' },
  '管理用户、积分、模型服务与任务运行。': {
    en: 'Manage users, credits, model services and task operations.',
    ar: 'أدر المستخدمين والأرصدة وخدمات النماذج وتشغيل المهام.',
  },
  纯白底: { en: 'Pure white', ar: 'أبيض نقي' },
  结果原因: { en: 'Outcome reason', ar: 'سبب النتيجة' },
  继续调整需求: { en: 'Keep adjusting the request', ar: 'متابعة تعديل الطلب' },
  '至少 6 个字，会记录在操作记录中。': {
    en: 'At least 6 characters; recorded in the audit log.',
    ar: '6 أحرف على الأقل؛ يُسجّل في سجل العمليات.',
  },
  详情页: { en: 'Detail pages', ar: 'صفحات التفاصيل' },
  '请先切换到与参考作品一致的图片或视频复刻。': {
    en: 'Switch to the image or video recreation that matches the reference first.',
    ar: 'انتقل أولًا إلى إعادة إنشاء الصورة أو الفيديو المطابقة للمرجع.',
  },
  '请等待复刻草稿加载完成。': {
    en: 'Please wait for the recreation draft to load.',
    ar: 'يرجى الانتظار حتى تُحمَّل مسودة إعادة الإنشاء.',
  },
  '请验证邮箱 {email}。': { en: 'Please verify {email}.', ar: 'يرجى التحقق من {email}.' },
  '请验证邮箱 {email}，验证后赠送 {credits} 试用积分。': {
    en: 'Please verify {email} to receive {credits} trial credits.',
    ar: 'يرجى التحقق من {email} للحصول على {credits} رصيدًا تجريبيًا.',
  },
  '读取产品失败，请重试': {
    en: 'Could not load the product. Please try again.',
    ar: 'تعذّر تحميل المنتج. يرجى المحاولة مجددًا.',
  },
  调用耗时: { en: 'Call duration', ar: 'مدة الاستدعاء' },
  资料库: { en: 'Library', ar: 'المكتبة' },
  资源名称: { en: 'Resource name', ar: 'اسم المورد' },
  资源地址: { en: 'Resource URL', ar: 'عنوان المورد' },
  资源调用记录: { en: 'Resource call log', ar: 'سجل استدعاءات الموارد' },
  输出背景: { en: 'Output background', ar: 'خلفية الإخراج' },
  '近 24 小时失败': { en: 'Failed in last 24 h', ar: 'فشلت خلال 24 ساعة' },
  '近 24 小时完成': { en: 'Completed in last 24 h', ar: 'اكتملت خلال 24 ساعة' },
  '近 24 小时消耗积分': { en: 'Credits used in last 24 h', ar: 'الأرصدة المستخدمة خلال 24 ساعة' },
  返回首页: { en: 'Back to home', ar: 'العودة إلى الرئيسية' },
  进行中: { en: 'Running', ar: 'قيد التشغيل' },
  进行中的任务: { en: 'Active tasks', ar: 'المهام الجارية' },
  连接创作模型: { en: 'Connect creative models', ar: 'ربط نماذج الإبداع' },
  '选择一个产品，自动填写卖点与商品图': {
    en: 'Choose a product to fill in selling points and photos',
    ar: 'اختر منتجًا لملء نقاط البيع والصور تلقائيًا',
  },
  '透明底 PNG': { en: 'Transparent PNG', ar: 'PNG شفاف' },
  '邮件服务暂未开启，请联系客服完成验证。': {
    en: 'Email delivery is not enabled yet. Please contact support to verify.',
    ar: 'إرسال البريد غير مفعّل بعد. يرجى التواصل مع الدعم لإكمال التحقق.',
  },
  邮箱已验证: { en: 'Email verified', ar: 'تم التحقق من البريد' },
  邮箱未验证: { en: 'Email not verified', ar: 'البريد غير مُتحقق منه' },
  '配置已保存，模型目录暂未同步。可以手动填写模型标识。': {
    en: 'Settings saved, but the model catalog has not synced. You can enter a model ID manually.',
    ar: 'حُفظت الإعدادات، لكن قائمة النماذج لم تُزامَن. يمكنك إدخال معرّف النموذج يدويًا.',
  },
  重新发送验证邮件: { en: 'Resend verification email', ar: 'إعادة إرسال رسالة التحقق' },
  重新检查: { en: 'Check again', ar: 'التحقق مجددًا' },
  错误代码: { en: 'Error code', ar: 'رمز الخطأ' },
  错误信息: { en: 'Error message', ar: 'رسالة الخطأ' },
  需要核对: { en: 'Needs review', ar: 'بحاجة إلى مراجعة' },
  '需要特别保留或调整的细节。': {
    en: 'Details to keep or adjust.',
    ar: 'التفاصيل المراد الحفاظ عليها أو تعديلها.',
  },
  '项；保留积分，不自动重新生成': {
    en: 'items; credits stay reserved and nothing is regenerated automatically',
    ar: 'عناصر؛ تبقى الأرصدة محجوزة ولا يُعاد التوليد تلقائيًا',
  },
  首选资源: { en: 'Primary resource', ar: 'المورد الأساسي' },
  '首选资源明确拒绝请求时，按顺序尝试已启用的备用资源。超时、结果未知或已受理的任务不会自动重复提交。':
    {
      en: 'When the primary resource explicitly rejects a request, enabled fallbacks are tried in order. Timeouts, unknown results and accepted tasks are never resubmitted automatically.',
      ar: 'عندما يرفض المورد الأساسي الطلب صراحةً، تُجرَّب الموارد الاحتياطية المفعّلة بالترتيب. لا يُعاد إرسال المهلات أو النتائج غير المعروفة أو المهام المقبولة تلقائيًا.',
    },
  验证没有完成: { en: 'Verification was not completed', ar: 'لم يكتمل التحقق' },
  '验证邮件已发送，请查收。': {
    en: 'Verification email sent. Please check your inbox.',
    ar: 'أُرسلت رسالة التحقق. يرجى مراجعة بريدك.',
  },
  高清放大: { en: 'HD upscale', ar: 'تكبير عالي الدقة' },
  '，下次一键带入卖点和商品图。': {
    en: ', then add selling points and photos in one click next time.',
    ar: '، ثم أضف نقاط البيع والصور بنقرة واحدة في المرة القادمة.',
  },
  判定未产出: { en: 'Mark as not produced', ar: 'تحديد كغير منتَج' },
  判定未产出并释放积分: {
    en: 'Mark as not produced and release credits',
    ar: 'تحديد كغير منتَج وتحرير الأرصدة',
  },
  '请先在模型服务商后台确认该请求没有产出。确认后待核对条目记为失败，商家预留的积分全部退回，商家可重新生成。':
    {
      en: "First confirm in the model provider's console that the request produced nothing. The held items are then marked failed, the merchant's reserved credits are fully returned, and they can generate again.",
      ar: 'تأكد أولًا من لوحة مزوّد النموذج أن الطلب لم يُنتج شيئًا. بعدها تُسجَّل العناصر المعلّقة كفاشلة وتُعاد أرصدة التاجر المحجوزة بالكامل ويمكنه التوليد مجددًا.',
    },
  核对依据: { en: 'Evidence', ar: 'دليل التحقق' },
  '至少 6 个字，例如服务商查询结果，会记录在操作记录中。': {
    en: 'At least 6 characters, such as the provider lookup result; recorded in the audit log.',
    ar: '6 أحرف على الأقل، مثل نتيجة الاستعلام لدى المزوّد؛ يُسجَّل في سجل العمليات.',
  },
  确认释放: { en: 'Confirm release', ar: 'تأكيد التحرير' },
  平台创作模型: { en: 'Platform creative model', ar: 'نموذج الإبداع الخاص بالمنصة' },
  '已释放该任务的预留积分。': {
    en: "The task's reserved credits were released.",
    ar: 'تم تحرير الأرصدة المحجوزة لهذه المهمة.',
  },
  '生成结果正在由平台核对，期间不会重复生成或重复扣费；如未产出，预留积分会全部退回。': {
    en: 'The platform is reviewing this result. Nothing is regenerated or charged twice meanwhile; if nothing was produced, the reserved credits are returned in full.',
    ar: 'تراجع المنصة هذه النتيجة. لن يُعاد التوليد أو الخصم مرتين خلال ذلك؛ وإذا لم يُنتج شيء تُعاد الأرصدة المحجوزة بالكامل.',
  },
  等待平台核对结果: { en: 'Waiting for platform review', ar: 'بانتظار مراجعة المنصة' },
  延长积分有效期: { en: 'Extend credit validity', ar: 'تمديد صلاحية الأرصدة' },
  恢复封存积分: { en: 'Restore archived credits', ar: 'استعادة الأرصدة المؤرشفة' },
  导入套餐目录: { en: 'Import plan catalog', ar: 'استيراد كتالوج الباقات' },
  配置推荐奖励: { en: 'Configure referral rewards', ar: 'إعداد مكافآت الإحالة' },
  推荐渠道权限: { en: 'Referral channel permission', ar: 'صلاحية قناة الإحالة' },
  配置默认权益: { en: 'Configure default entitlements', ar: 'إعداد الاستحقاقات الافتراضية' },
  解除支付风险: { en: 'Resolve payment risk', ar: 'معالجة مخاطر الدفع' },
  处理申诉: { en: 'Resolve appeal', ar: 'معالجة الاعتراض' },
  '平台文本模型暂未开放，暂时无法生成完整设计方案。图片生成服务不能用于生成设计方案。': {
    en: 'The platform text model is not available yet, so full design plans cannot be generated. Image generation cannot produce design plans.',
    ar: 'نموذج النص الخاص بالمنصة غير متاح بعد، لذا لا يمكن إنشاء خطط تصميم كاملة. لا يمكن لتوليد الصور إنتاج خطط التصميم.',
  },
  '平台文本模型暂未开放，暂时无法生成创作建议。': {
    en: 'The platform text model is not available yet, so creative suggestions cannot be generated.',
    ar: 'نموذج النص الخاص بالمنصة غير متاح بعد، لذا لا يمكن إنشاء اقتراحات إبداعية.',
  },
  前往模型服务: { en: 'Open model services', ar: 'فتح خدمات النماذج' },
  '平台图片模型暂未开放，请联系平台管理员': {
    en: 'The platform image model is not available yet. Please contact the platform administrator.',
    ar: 'نموذج الصور الخاص بالمنصة غير متاح بعد. يرجى التواصل مع مسؤول المنصة.',
  },
  '平台文本模型暂未开放，请联系平台管理员': {
    en: 'The platform text model is not available yet. Please contact the platform administrator.',
    ar: 'نموذج النص الخاص بالمنصة غير متاح بعد. يرجى التواصل مع مسؤول المنصة.',
  },
  '平台视频模型暂未开放，请联系平台管理员': {
    en: 'The platform video model is not available yet. Please contact the platform administrator.',
    ar: 'نموذج الفيديو الخاص بالمنصة غير متاح بعد. يرجى التواصل مع مسؤول المنصة.',
  },
  平台图片模型: { en: 'Platform image model', ar: 'نموذج الصور الخاص بالمنصة' },
  平台文本模型: { en: 'Platform text model', ar: 'نموذج النص الخاص بالمنصة' },
  '平台文本模型暂未开放，可关闭思考模式直接生成。': {
    en: 'The platform text model is not available yet. Turn off thinking mode to generate directly.',
    ar: 'نموذج النص الخاص بالمنصة غير متاح بعد. أوقف وضع التفكير للتوليد مباشرة.',
  },
  '填写服务地址与密钥即可自动获取模型列表；可为每种用途添加备用资源，首选不可用时自动切换。': {
    en: 'Enter the service address and key to load the model list automatically. Add fallback resources for each purpose; they take over when the primary is unavailable.',
    ar: 'أدخل عنوان الخدمة والمفتاح لتحميل قائمة النماذج تلقائيًا. أضف موارد احتياطية لكل غرض؛ تتولى العمل عند تعذّر المورد الأساسي.',
  },
  已启用: {
    en: 'Enabled',
    ar: 'مفعّل',
  },
  设为首选: {
    en: 'Make primary',
    ar: 'تعيين كأساسي',
  },
  '先保存此备用资源的地址、密钥和模型，再设为首选。': {
    en: 'Save this fallback’s address, key and model first, then make it primary.',
    ar: 'احفظ عنوان هذا المورد الاحتياطي ومفتاحه ونموذجه أولًا، ثم عيّنه كأساسي.',
  },
  '已将「{name}」设为首选资源，原首选资源已转为备用。': {
    en: '“{name}” is now the primary resource; the previous primary became a fallback.',
    ar: 'أصبح «{name}» المورد الأساسي، وتحوّل المورد الأساسي السابق إلى احتياطي.',
  },
  选择模型: {
    en: 'Choose a model',
    ar: 'اختيار نموذج',
  },
  启用并保存: {
    en: 'Enable and save',
    ar: 'التفعيل والحفظ',
  },
  '已保存 {hint}，留空则保留': {
    en: 'Saved {hint}; leave empty to keep it',
    ar: 'محفوظ {hint}؛ اتركه فارغًا للإبقاء عليه',
  },
  '已获取 {count} 个模型，在下方下拉框中选择。': {
    en: 'Loaded {count} models. Choose one from the dropdown below.',
    ar: 'تم تحميل {count} نموذجًا. اختر واحدًا من القائمة أدناه.',
  },
  刷新模型列表: {
    en: 'Refresh model list',
    ar: 'تحديث قائمة النماذج',
  },
  '从下拉列表选择，也可以直接输入服务商提供的准确标识。': {
    en: 'Choose from the dropdown, or type the exact ID from your provider.',
    ar: 'اختر من القائمة، أو اكتب المعرّف الدقيق من مزوّد الخدمة.',
  },
  '选择模型后自动识别，一般无需修改。': {
    en: 'Detected from the model; usually no change is needed.',
    ar: 'يُكتشف تلقائيًا من النموذج؛ لا حاجة عادةً لتغييره.',
  },
  '参考复刻需要能读取图片的视觉模型，可从同一列表选择。': {
    en: 'Reference recreation needs a model that can read images; choose it from the same list.',
    ar: 'تتطلب إعادة الإنشاء المرجعية نموذجًا يقرأ الصور؛ اختره من القائمة نفسها.',
  },
  '高级：模型目录地址': {
    en: 'Advanced: model directory address',
    ar: 'متقدم: عنوان دليل النماذج',
  },
  '留空时自动尝试同站点的 /v1/models；需与服务地址同一站点。': {
    en: 'When empty, /v1/models on the same site is tried. Must be on the same site as the service address.',
    ar: 'عند تركه فارغًا تُجرَّب /v1/models على الموقع نفسه. يجب أن يكون على موقع عنوان الخدمة نفسه.',
  },
  保存配置: {
    en: 'Save settings',
    ar: 'حفظ الإعدادات',
  },
  '保存与刷新模型列表不会提交生成任务。实际模型费用由服务商收取。': {
    en: 'Saving and refreshing the model list never submit a generation. Model fees are charged by the provider.',
    ar: 'لا يؤدي الحفظ وتحديث قائمة النماذج إلى إرسال أي توليد. يفرض مزوّد الخدمة رسوم النماذج.',
  },
  失败根因: {
    en: 'Root cause',
    ar: 'السبب الجذري',
  },
  上游原话: {
    en: 'Upstream message',
    ar: 'رسالة المزوّد',
  },
  需求规划: {
    en: 'Planning',
    ar: 'التخطيط',
  },
  任务执行: {
    en: 'Execution',
    ar: 'التنفيذ',
  },
  备用: {
    en: 'Fallback',
    ar: 'احتياطي',
  },
  尚未获取模型列表: { en: 'Model list not loaded yet', ar: 'لم تُحمَّل قائمة النماذج بعد' },
  '在下方下拉框中选择。': {
    en: 'Choose one from the dropdown below.',
    ar: 'اختر واحدًا من القائمة أدناه.',
  },
  '完成，正在展示作品': {
    en: 'Done, showing your work',
    ar: 'اكتمل، جارٍ عرض العمل',
  },
  预计进度: {
    en: 'Estimated progress',
    ar: 'التقدم المتوقع',
  },
  已用时: {
    en: 'Elapsed',
    ar: 'المدة المنقضية',
  },
  '比预计稍慢，仍在继续': {
    en: 'A little slower than expected, still working',
    ar: 'أبطأ قليلًا من المتوقع، ما زال العمل جاريًا',
  },
  '预计约 {minutes} 分钟': {
    en: 'About {minutes} min expected',
    ar: 'حوالي {minutes} دقيقة متوقعة',
  },
  '排队中，即将开始': {
    en: 'Queued, starting soon',
    ar: 'في قائمة الانتظار، سيبدأ قريبًا',
  },
  '作品已生成，正在保存': {
    en: 'Generated, saving your work',
    ar: 'تم التوليد، جارٍ حفظ العمل',
  },
  正在生成视频: {
    en: 'Generating the video',
    ar: 'جارٍ توليد الفيديو',
  },
  正在准备画面: {
    en: 'Preparing the scene',
    ar: 'جارٍ تجهيز المشهد',
  },
  正在生成图片: {
    en: 'Generating the image',
    ar: 'جارٍ توليد الصورة',
  },
  '备选方案：改为直接文生视频': {
    en: 'Alternative: generate the video directly from text',
    ar: 'بديل: توليد الفيديو مباشرة من النص',
  },
  '这次在生成首帧时就停止了，视频还没提交。改为文生视频后不需要图片模型，也不收首帧费用；画面与动作沿用已确认的方案。':
    {
      en: 'This run stopped while making the first frame, before any video was submitted. Text-to-video needs no image model and no first-frame charge; the confirmed scene and motion are kept.',
      ar: 'توقف هذا التشغيل أثناء إنشاء الإطار الأول وقبل إرسال أي فيديو. لا يحتاج تحويل النص إلى فيديو إلى نموذج صور ولا رسوم إطار أول؛ ويُحتفظ بالمشهد والحركة المعتمدين.',
    },
  改用文生视频重试: {
    en: 'Retry as text-to-video',
    ar: 'إعادة المحاولة كنص إلى فيديو',
  },
  思考模式的规划模型暂时连接不上: {
    en: 'The planning model for thinking mode is unreachable right now',
    ar: 'نموذج التخطيط لوضع التفكير غير متاح حاليًا',
  },
  '内容已保留，尚未提交生成、未扣积分。可以先关闭思考模式，用你的原话直接生成（视频会直接文生视频）；也可以稍后再点生成重试。':
    {
      en: 'Your content is kept; nothing was generated or charged. Turn off thinking mode to generate directly from your words (videos go straight to text-to-video), or press generate again later.',
      ar: 'تم الاحتفاظ بالمحتوى؛ لم يُولَّد شيء ولم تُخصم نقاط. أوقف وضع التفكير للتوليد مباشرة من كلماتك (يتحول الفيديو مباشرة من النص)، أو اضغط توليد لاحقًا.',
    },
  '内容已保留，尚未提交生成、未扣积分。参考复刻与分组物料需要规划模型，请稍后再点生成重试。': {
    en: 'Your content is kept; nothing was generated or charged. Reference recreation and grouped sets need the planning model, so press generate again later.',
    ar: 'تم الاحتفاظ بالمحتوى؛ لم يُولَّد شيء ولم تُخصم نقاط. تحتاج إعادة الإنشاء المرجعية والمجموعات إلى نموذج التخطيط، فاضغط توليد لاحقًا.',
  },
  改为直接生成: {
    en: 'Generate directly',
    ar: 'توليد مباشر',
  },
  按作品类型查看任务: { en: 'Filter tasks by media type', ar: 'تصفية المهام حسب نوع الوسائط' },
  正在读取任务: { en: 'Loading tasks', ar: 'جارٍ تحميل المهام' },
};
