import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { templates } from "@/db/schema";
import { asc } from "drizzle-orm";
import { getSessionUser, isAuthorizedRole } from "@/lib/auth/session";
import { createTemplateSchema } from "@/lib/validation/schemas";
import { sanitizeText } from "@/lib/security/sanitize";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const list = await db
    .select()
    .from(templates)
    .orderBy(asc(templates.createdAt));

  return NextResponse.json({ templates: list });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isAuthorizedRole(user.role, ["admin", "operator"])) {
    return NextResponse.json(
      { error: "Forbidden: admin or operator role required" },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = createTemplateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const [created] = await db
    .insert(templates)
    .values({
      slug: parsed.data.slug,
      category: parsed.data.category,
      priority: parsed.data.priority,
      titleEs: sanitizeText(parsed.data.titleEs),
      titleEn: sanitizeText(parsed.data.titleEn),
      bodyEs: sanitizeText(parsed.data.bodyEs),
      bodyEn: sanitizeText(parsed.data.bodyEn),
      ctaLabelEs: parsed.data.ctaLabelEs
        ? sanitizeText(parsed.data.ctaLabelEs)
        : null,
      ctaLabelEn: parsed.data.ctaLabelEn
        ? sanitizeText(parsed.data.ctaLabelEn)
        : null,
      variables: parsed.data.variables ?? [],
      createdBy: user.id,
    })
    .returning();

  return NextResponse.json({ template: created }, { status: 201 });
}
