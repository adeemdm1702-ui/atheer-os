import React from 'react';
import { Printer, X, CheckCircle2, ShieldAlert } from 'lucide-react';
import { CATEGORY_LABELS, formatDzd, labelOf, LEVEL_LABELS, METHOD_LABELS, type Lang, t } from '../lib/i18n.ts';

export type PrintPayload =
  | { kind: 'receipt'; payment: any; branchName?: string }
  | { kind: 'student_card'; student: any; branchName?: string }
  | { kind: 'certificate'; certificate: any }
  | { kind: 'enrollment'; student: any; enrollment: any; branchName?: string }
  | { kind: 'report'; title: string; rows: Array<{ label: string; value: string }>; generatedAt: string; subtitle?: string };

interface Props {
  payload: PrintPayload | null;
  lang: Lang;
  onClose: () => void;
}

export const PrintSheet: React.FC<Props> = ({ payload, lang, onClose }) => {
  if (!payload) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 print:static print:bg-white print:p-0">
      <div className="bg-white w-full max-w-3xl max-h-[92vh] overflow-y-auto border border-slate-200 shadow-2xl rounded-lg print-surface">
        {/* Toolbar hidden when printing */}
        <div className="no-print sticky top-0 z-10 flex items-center justify-between px-6 py-3 bg-[#0B1E45] text-white">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Printer className="w-4 h-4" />
            <span>{t(lang, 'معاينة الطباعة — ATHEER OS', 'Aperçu impression — ATHEER OS')}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-1.5 text-xs font-semibold bg-[#1342C4] hover:bg-[#0F35A3] text-white rounded transition-colors whitespace-nowrap cursor-pointer"
            >
              {t(lang, 'طباعة الآن', 'Imprimer')}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 hover:bg-white/10 rounded transition-colors cursor-pointer"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Document Content */}
        <div className="p-8 print:p-4 text-slate-900">
          {payload.kind === 'receipt' && (
            <div className="border border-slate-300 p-6 max-w-xl mx-auto">
              <div className="flex items-center justify-between border-b-2 border-[#0B1E45] pb-4 mb-5">
                <div className="flex items-center gap-3">
                  <img
                    src="/assets/aistudio/1798226099480_e15a4b7e.jpg"
                    alt="Atheer Logo"
                    className="w-12 h-12 rounded object-cover"
                    referrerPolicy="no-referrer"
                  />
                  <div>
                    <h2 className="text-lg font-bold text-[#0B1E45]">
                      {t(lang, 'مجمع أثير للتعليم والتكوين', "Complexe Atheer d'Éducation")}
                    </h2>
                    <p className="text-xs text-slate-600">
                      {payload.branchName || t(lang, 'المقر الرئيسي — تيارت 14000', 'Siège Principal — Tiaret 14000')} · 06.74.77.96.39
                    </p>
                  </div>
                </div>
                <div className="text-end">
                  <div className="text-xs font-semibold text-[#1342C4]">
                    {t(lang, 'وصل دفع رسمي', 'REÇU DE PAIEMENT')}
                  </div>
                  <div className="font-mono text-sm font-bold tabular-nums mt-0.5">
                    {payload.payment.reference}
                  </div>
                </div>
              </div>

              {payload.payment.status !== 'verified' && (
                <div className="mb-4 p-3 border border-red-300 bg-red-50 text-red-800 text-xs flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>
                    {payload.payment.status === 'reversed'
                      ? t(lang, 'هذا الوصل تم عكس قيده المالي', 'Ce reçu a été contre-passé (annulé comptablement)')
                      : t(lang, 'قيد عكسي محاسبي', 'Écriture de contre-passation')}
                    {payload.payment.reversalReason ? ` — ${payload.payment.reversalReason}` : ''}
                  </span>
                </div>
              )}

              <div className="space-y-3 text-sm border-b border-slate-200 pb-5 mb-5">
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">{t(lang, 'الدافع / المتكون', 'Payeur / Apprenant')}</span>
                  <span className="font-semibold">{payload.payment.payerName}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">{t(lang, 'النشاط', 'Activité')}</span>
                  <span>{labelOf(CATEGORY_LABELS, payload.payment.category, lang)}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">{t(lang, 'البيان', 'Description')}</span>
                  <span className="text-end">{payload.payment.description}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">{t(lang, 'طريقة الدفع', 'Mode de règlement')}</span>
                  <span>{labelOf(METHOD_LABELS, payload.payment.paymentMethod, lang)}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">{t(lang, 'التاريخ', 'Date')}</span>
                  <span className="font-mono tabular-nums">{payload.payment.paidDate}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">{t(lang, 'حرر بواسطة', 'Enregistré par')}</span>
                  <span>{payload.payment.authorName}</span>
                </div>
              </div>

              <div className="flex items-center justify-between bg-[#F4F6FA] border border-slate-200 px-5 py-4 mb-6">
                <span className="text-sm font-semibold text-[#0B1E45]">
                  {t(lang, 'المبلغ المحصل', 'Montant perçu')}
                </span>
                <span className="text-2xl font-bold font-mono tabular-nums text-[#1342C4]">
                  {formatDzd(payload.payment.amountDzd, lang)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-8 text-xs text-slate-600 pt-4">
                <div>
                  <div className="font-semibold text-slate-800 mb-8">{t(lang, 'توقيع المتكون / الولي', 'Signature Payeur')}</div>
                  <div className="border-t border-slate-300 pt-1">{t(lang, 'النسخة التجريبية — ATHEER OS', 'Édition Démo — ATHEER OS')}</div>
                </div>
                <div className="text-end">
                  <div className="font-semibold text-slate-800 mb-8">{t(lang, 'ختم وتوقيع الإدارة', 'Cachet & Signature')}</div>
                  <div className="border-t border-slate-300 pt-1">{t(lang, 'مجمع أثير تيارت', 'Complexe Atheer Tiaret')}</div>
                </div>
              </div>
            </div>
          )}

          {payload.kind === 'student_card' && (
            <div className="max-w-md mx-auto border-2 border-[#0B1E45] overflow-hidden">
              <div className="bg-[#0B1E45] text-white px-5 py-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <img
                    src="/assets/aistudio/1798226099480_e15a4b7e.jpg"
                    alt="Atheer"
                    className="w-10 h-10 rounded object-cover"
                    referrerPolicy="no-referrer"
                  />
                  <div>
                    <div className="font-bold text-sm">{t(lang, 'مجمع أثير — بطاقة متكون', 'COMPLEXE ATHEER — CARTE')}</div>
                    <div className="text-[11px] text-blue-200">{payload.branchName || t(lang, 'تيارت، الجزائر', 'Tiaret, Algérie')}</div>
                  </div>
                </div>
                <span className="font-mono text-xs tabular-nums text-blue-200">2026/2027</span>
              </div>
              <div className="p-5 space-y-3 bg-white">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="text-xs text-slate-500">{t(lang, 'الاسم واللقب', 'Nom complet')}</div>
                    <div className="text-lg font-bold text-[#0B1E45]">{payload.student.fullNameAr}</div>
                    <div className="text-xs font-medium text-slate-600">{payload.student.fullNameFr}</div>
                  </div>
                  <div className="w-14 h-16 border border-slate-300 bg-slate-50 flex items-center justify-center text-xs text-slate-400 shrink-0">
                    PHOTO
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs pt-3 border-t border-slate-200">
                  <div>
                    <div className="text-slate-500">{t(lang, 'رمز المتكون', 'Matricule')}</div>
                    <div className="font-mono font-bold tabular-nums">{payload.student.studentCode}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">{t(lang, 'المستوى', 'Niveau')}</div>
                    <div className="font-semibold">{labelOf(LEVEL_LABELS, payload.student.schoolLevel, lang)}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">{t(lang, 'الهاتف', 'Téléphone')}</div>
                    <div className="font-mono tabular-nums">{payload.student.phone}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">{t(lang, 'تاريخ التسجيل', 'Inscrit le')}</div>
                    <div className="font-mono tabular-nums">{payload.student.registeredAt}</div>
                  </div>
                </div>
                <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
                  <span>{t(lang, 'مؤسسة أثير للتعليم والتكوين', 'Atheer Éducation & Formation')}</span>
                  <span className="font-mono tabular-nums">06.74.77.96.39</span>
                </div>
              </div>
            </div>
          )}

          {payload.kind === 'certificate' && (
            <div
              dir={payload.certificate.language === 'ar' ? 'rtl' : 'ltr'}
              className="border-[6px] border-[#1342C4] p-8 bg-white text-center relative"
            >
              <div className="border border-slate-300 p-8">
                <div className="flex items-center justify-between mb-6">
                  <img
                    src="/assets/aistudio/1798226099480_e15a4b7e.jpg"
                    alt="Atheer"
                    className="w-14 h-14 rounded object-cover"
                    referrerPolicy="no-referrer"
                  />
                  <div className="text-xs font-mono tabular-nums text-slate-500">
                    {payload.certificate.certificateCode}
                  </div>
                </div>

                {payload.certificate.language === 'de' ? (
                  <>
                    <h1 className="text-3xl font-extrabold tracking-widest text-[#0B1E45] mb-1">ZERTIFIKAT</h1>
                    <p className="text-xs font-semibold tracking-widest text-[#1342C4] mb-6">ATHIR SCHULE — TIARET</p>
                    <p className="text-sm text-slate-600 mb-3">Der Schulleiter der ATHIR SCHULE — TIARET bestätigt, dass</p>
                    <h2 className="text-2xl font-bold text-[#0B1E45] border-b border-slate-300 inline-block px-8 pb-2 mb-4">
                      {payload.certificate.studentNameFr || payload.certificate.studentNameAr}
                    </h2>
                    <p className="text-sm text-slate-700 max-w-lg mx-auto mb-8">
                      den Kurs <strong>{payload.certificate.programTitleFr}</strong> erfolgreich abgeschlossen und die Abschlussprüfung
                      {payload.certificate.levelLabel ? ` der Stufe ${payload.certificate.levelLabel}` : ''} bestanden hat.
                    </p>
                  </>
                ) : payload.certificate.language === 'en' ? (
                  <>
                    <h1 className="text-3xl font-extrabold tracking-widest text-[#0B1E45] mb-1">CERTIFICATE</h1>
                    <p className="text-xs font-semibold tracking-widest text-[#1342C4] mb-6">ATHEER SCHOOL — TIARET</p>
                    <p className="text-sm text-slate-600 mb-3">The director of Atheer School Tiaret certifies that</p>
                    <h2 className="text-2xl font-bold text-[#0B1E45] border-b border-slate-300 inline-block px-8 pb-2 mb-4">
                      {payload.certificate.studentNameFr || payload.certificate.studentNameAr}
                    </h2>
                    <p className="text-sm text-slate-700 max-w-lg mx-auto mb-8">
                      has successfully completed <strong>{payload.certificate.programTitleFr}</strong>
                      {payload.certificate.levelLabel ? ` — Level ${payload.certificate.levelLabel}` : ''}.
                    </p>
                  </>
                ) : payload.certificate.language === 'fr' ? (
                  <>
                    <h1 className="text-3xl font-bold text-[#0B1E45] mb-1">ATTESTATION</h1>
                    <p className="text-xs font-semibold tracking-wider text-[#1342C4] mb-6">COMPLEXE ATHEER — TIARET</p>
                    <p className="text-sm text-slate-600 mb-3">La direction du Complexe Atheer atteste que</p>
                    <h2 className="text-2xl font-bold text-[#0B1E45] border-b border-slate-300 inline-block px-8 pb-2 mb-4">
                      {payload.certificate.studentNameFr || payload.certificate.studentNameAr}
                    </h2>
                    <p className="text-sm text-slate-700 max-w-lg mx-auto mb-8">
                      a suivi avec succès le programme <strong>{payload.certificate.programTitleFr}</strong>
                      {payload.certificate.levelLabel ? ` (${payload.certificate.levelLabel})` : ''}.
                    </p>
                  </>
                ) : (
                  <>
                    <h1 className="text-3xl font-extrabold text-[#0B1E45] mb-1">شهادة تكوين وتأهيل</h1>
                    <p className="text-xs font-semibold text-[#1342C4] mb-6">مجمع أثير للتعليم والتكوين — تيارت</p>
                    <p className="text-sm text-slate-600 mb-3">تشهد إدارة مجمع أثير بولاية تيارت أن المتربص(ة):</p>
                    <h2 className="text-2xl font-bold text-[#0B1E45] border-b border-slate-300 inline-block px-8 pb-2 mb-4">
                      {payload.certificate.studentNameAr}
                    </h2>
                    <p className="text-sm text-slate-700 max-w-lg mx-auto mb-8">
                      قد أتم(ت) بنجاح متطلبات برنامج <strong>{payload.certificate.programTitleAr}</strong>
                      {payload.certificate.levelLabel ? ` بتقدير / مستوى: ${payload.certificate.levelLabel}` : ''}.
                    </p>
                  </>
                )}

                <div className="flex items-end justify-between text-xs text-slate-700 pt-8">
                  <div className="text-start">
                    <div className="font-semibold mb-6">
                      {payload.certificate.language === 'de' ? 'DER LEHRER' : payload.certificate.language === 'ar' ? 'الأستاذ / المكون' : 'LE FORMATEUR'}
                    </div>
                    <div>{payload.certificate.trainerName || '—'}</div>
                  </div>
                  <div className="flex flex-col items-center">
                    <CheckCircle2 className="w-10 h-10 text-[#1342C4] mb-1" />
                    <span className="font-mono tabular-nums text-[11px]">{payload.certificate.issuedDate}</span>
                  </div>
                  <div className="text-end">
                    <div className="font-semibold mb-6">
                      {payload.certificate.language === 'de' ? 'DER SCHULLEITER' : payload.certificate.language === 'ar' ? 'المدير العام' : 'LE DIRECTEUR'}
                    </div>
                    <div>{payload.certificate.issuedByName}</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {payload.kind === 'enrollment' && (
            <div className="border border-slate-300 p-6 max-w-2xl mx-auto">
              <div className="flex items-center justify-between border-b-2 border-[#0B1E45] pb-4 mb-5">
                <div className="flex items-center gap-3">
                  <img
                    src="/assets/aistudio/1798226099480_e15a4b7e.jpg"
                    alt="Atheer"
                    className="w-12 h-12 rounded object-cover"
                    referrerPolicy="no-referrer"
                  />
                  <div>
                    <h2 className="text-lg font-bold text-[#0B1E45]">{t(lang, 'شهادة تسجيل', 'Confirmation d’inscription')}</h2>
                    <p className="text-xs text-slate-500">{payload.branchName || t(lang, 'مجمع أثير تيارت', 'Complexe Atheer Tiaret')}</p>
                  </div>
                </div>
                <span className="font-mono text-xs tabular-nums">{payload.student.studentCode}</span>
              </div>
              <div className="space-y-2 text-sm mb-6">
                <p><strong>{t(lang, 'المتكون:', 'Apprenant :')}</strong> {payload.student.fullNameAr} / {payload.student.fullNameFr}</p>
                <p><strong>{t(lang, 'البرنامج:', 'Programme :')}</strong> {lang === 'ar' ? payload.enrollment.programTitleAr : payload.enrollment.programTitleFr}</p>
                <p><strong>{t(lang, 'المبلغ المتفق عليه:', 'Tarif convenu :')}</strong> <span className="font-mono tabular-nums">{formatDzd(payload.enrollment.agreedFeeDzd, lang)}</span></p>
                <p><strong>{t(lang, 'المدفوع:', 'Payé :')}</strong> <span className="font-mono tabular-nums">{formatDzd(payload.enrollment.paidTotalDzd, lang)}</span></p>
                <p><strong>{t(lang, 'المتبقي:', 'Reste à payer :')}</strong> <span className="font-mono tabular-nums">{formatDzd(payload.enrollment.balanceDzd, lang)}</span></p>
              </div>
            </div>
          )}

          {payload.kind === 'report' && (
            <div className="border border-slate-200 p-6">
              <div className="flex items-center justify-between border-b-2 border-[#0B1E45] pb-4 mb-6">
                <div className="flex items-center gap-3">
                  <img
                    src="/assets/aistudio/1798226099480_e15a4b7e.jpg"
                    alt="Atheer"
                    className="w-11 h-11 rounded object-cover"
                    referrerPolicy="no-referrer"
                  />
                  <div>
                    <h2 className="text-lg font-bold text-[#0B1E45]">{payload.title}</h2>
                    {payload.subtitle && <p className="text-xs text-slate-500">{payload.subtitle}</p>}
                  </div>
                </div>
                <div className="text-end text-xs text-slate-500 font-mono tabular-nums">{payload.generatedAt}</div>
              </div>
              <table className="w-full text-sm border-collapse">
                <tbody>
                  {payload.rows.map((r, i) => (
                    <tr key={i} className="border-b border-slate-200">
                      <td className="py-2.5 text-slate-600">{r.label}</td>
                      <td className="py-2.5 font-mono font-semibold tabular-nums text-end">{r.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
