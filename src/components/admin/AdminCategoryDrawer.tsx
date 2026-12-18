import type { Dispatch, FormEvent, SetStateAction } from "react";
import { Save } from "lucide-react";
import { ImageUpload } from "@/components/admin/ImageUpload";
import { slugify } from "@/components/admin/admin-types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import type { Category } from "@/data/products";
import { useAdminI18n } from "@/lib/admin-i18n";

interface AdminCategoryDrawerProps {
  categoryDraft: Category | null;
  setCategoryDraft: Dispatch<SetStateAction<Category | null>>;
  categoryIsNew: boolean;
  categoryIdManual: boolean;
  setCategoryIdManual: (value: boolean) => void;
  busy: boolean;
  imageUploading: boolean;
  setImageUploading: (uploading: boolean) => void;
  previewReadOnly: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

export function AdminCategoryDrawer({
  categoryDraft,
  setCategoryDraft,
  categoryIsNew,
  categoryIdManual,
  setCategoryIdManual,
  busy,
  imageUploading,
  setImageUploading,
  previewReadOnly,
  onSubmit,
}: AdminCategoryDrawerProps) {
  const { ta } = useAdminI18n();

  return (
    <Sheet
      open={Boolean(categoryDraft)}
      onOpenChange={(open) => {
        if (!open) setCategoryDraft(null);
      }}
    >
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader className="text-start">
          <SheetTitle>
            {categoryDraft
              ? categoryIsNew
                ? ta("newCategory")
                : ta("editCategory")
              : ta("categoryDetails")}
          </SheetTitle>
          <SheetDescription>{ta("categoryHelpText")}</SheetDescription>
        </SheetHeader>

        {categoryDraft && (
          <form onSubmit={onSubmit} className="mt-5 space-y-3.5 pb-6">
            <div className="space-y-1">
              <Label htmlFor="category-name">{ta("categoryName")}</Label>
              <Input
                id="category-name"
                required
                minLength={2}
                value={categoryDraft.name}
                onChange={(event) => {
                  const nextName = event.target.value;
                  setCategoryDraft((draft) =>
                    draft
                      ? {
                          ...draft,
                          name: nextName,
                          id: categoryIsNew && !categoryIdManual ? slugify(nextName) : draft.id,
                        }
                      : draft,
                  );
                }}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="category-id">{ta("categoryId")}</Label>
              <Input
                id="category-id"
                required
                dir="ltr"
                readOnly={!categoryIsNew}
                disabled={!categoryIsNew}
                value={categoryDraft.id}
                onChange={(event) => {
                  setCategoryIdManual(true);
                  setCategoryDraft((draft) =>
                    draft ? { ...draft, id: slugify(event.target.value) } : draft,
                  );
                }}
              />
              {!categoryIsNew && (
                <p className="text-xs text-muted-foreground">{ta("idLockedHint")}</p>
              )}
            </div>
            <div className="space-y-1">
              <Label htmlFor="category-description">{ta("description")}</Label>
              <Textarea
                id="category-description"
                rows={3}
                value={categoryDraft.description}
                onChange={(event) =>
                  setCategoryDraft((draft) =>
                    draft ? { ...draft, description: event.target.value } : draft,
                  )
                }
              />
            </div>
            <ImageUpload
              value={categoryDraft.image}
              onChange={(image) =>
                setCategoryDraft((draft) => (draft ? { ...draft, image } : draft))
              }
              folder="categories"
              label={ta("categoryImage")}
              disabled={busy}
              onUploadingChange={setImageUploading}
            />
            <div className="space-y-1">
              <Label htmlFor="category-sort">{ta("sortOrder")}</Label>
              <Input
                id="category-sort"
                type="number"
                min="0"
                dir="ltr"
                value={categoryDraft.sortOrder}
                onChange={(event) =>
                  setCategoryDraft((draft) =>
                    draft ? { ...draft, sortOrder: Number(event.target.value) } : draft,
                  )
                }
              />
            </div>
            <label className="flex min-h-10 items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={categoryDraft.isActive}
                onChange={(event) =>
                  setCategoryDraft((draft) =>
                    draft ? { ...draft, isActive: event.target.checked } : draft,
                  )
                }
                className="h-4 w-4 accent-primary"
              />
              {ta("visibleInStorefront")}
            </label>
            <div className="flex gap-2 pt-2">
              <Button
                type="submit"
                className="h-11 flex-1"
                disabled={busy || imageUploading || previewReadOnly}
              >
                <Save className="h-4 w-4" />
                {ta("saveCategory")}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-11"
                onClick={() => setCategoryDraft(null)}
              >
                {ta("closeEditor")}
              </Button>
            </div>
          </form>
        )}
      </SheetContent>
    </Sheet>
  );
}
