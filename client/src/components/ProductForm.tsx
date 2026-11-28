import { useState, type FormEvent } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { useCategories, useSubcategories } from "@/lib/queries";
import type { ProductInput } from "@/types/product";
import { toFormErrors } from "@/utils/api-errors";
import { hasErrors, validateProduct, type ProductFormErrors } from "@/utils/validation";

const EMPTY: ProductInput = {
  upcDescription: "",
  upcCode: "",
  categoryCode: "",
  subCategoryCode: "",
};

interface ProductFormProps {
  initial?: ProductInput;
  submitLabel: string;
  cancelHref: string;
  /** La página decide qué mutación ejecutar; el formulario no conoce la API. */
  onSubmit: (input: ProductInput) => Promise<unknown>;
}

export function ProductForm({ initial = EMPTY, submitLabel, cancelHref, onSubmit }: ProductFormProps) {
  const [values, setValues] = useState<ProductInput>(initial);
  const [errors, setErrors] = useState<ProductFormErrors>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const categories = useCategories();
  const subcategories = useSubcategories(values.categoryCode);

  const set = (field: keyof ProductInput, value: string) => {
    setValues((v) => ({ ...v, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
  };

  // HU-E3: al cambiar la categoría se limpia la subcategoría (en el evento,
  // no en un efecto, para no borrarla al abrir un producto en edición).
  const changeCategory = (categoryCode: string) => {
    setValues((v) => ({ ...v, categoryCode, subCategoryCode: "" }));
    setErrors((e) => ({ ...e, categoryCode: undefined, subCategoryCode: undefined }));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setGeneralError(null);
    const clientErrors = validateProduct(values);
    if (hasErrors(clientErrors)) {
      setErrors(clientErrors);
      return;
    }
    setSubmitting(true);
    try {
      await onSubmit(values);
    } catch (error) {
      const { fields, general } = toFormErrors(error);
      setErrors(fields);
      setGeneralError(general);
    } finally {
      setSubmitting(false);
    }
  };

  const categoryOptions = (categories.data ?? []).map((c) => ({
    value: c.code,
    label: c.name ? `${c.code} — ${c.name}` : c.code,
  }));
  const subcategoryOptions = (subcategories.data ?? []).map((s) => ({
    value: s.code,
    label: s.code,
  }));

  return (
    <form onSubmit={handleSubmit} noValidate className="flex max-w-xl flex-col gap-4 rounded-lg border border-slate-200 bg-white p-5">
      {generalError && <ErrorMessage message={generalError} />}
      {categories.isError && <ErrorMessage message="No se pudieron cargar las categorías" />}

      <FormField id="upcDescription" label="Descripción" error={errors.upcDescription}>
        <Input
          id="upcDescription"
          value={values.upcDescription}
          maxLength={255}
          invalid={!!errors.upcDescription}
          onChange={(e) => set("upcDescription", e.target.value)}
        />
      </FormField>

      <FormField id="upcCode" label="Código UPC" required error={errors.upcCode} hint="12 dígitos, se conservan los ceros a la izquierda">
        <Input
          id="upcCode"
          inputMode="numeric"
          value={values.upcCode}
          maxLength={14}
          invalid={!!errors.upcCode}
          aria-describedby={errors.upcCode ? "upcCode-error" : undefined}
          onChange={(e) => set("upcCode", e.target.value)}
        />
      </FormField>

      <FormField id="categoryCode" label="Categoría" required error={errors.categoryCode}>
        <Select
          id="categoryCode"
          value={values.categoryCode}
          placeholder={categories.isLoading ? "Cargando…" : "Seleccione una categoría"}
          options={categoryOptions}
          invalid={!!errors.categoryCode}
          onChange={(e) => changeCategory(e.target.value)}
        />
      </FormField>

      <FormField id="subCategoryCode" label="SubCategoría" required error={errors.subCategoryCode}>
        <Select
          id="subCategoryCode"
          value={values.subCategoryCode}
          placeholder={
            !values.categoryCode
              ? "Primero elija una categoría"
              : subcategories.isLoading
                ? "Cargando…"
                : "Seleccione una subcategoría"
          }
          options={subcategoryOptions}
          disabled={!values.categoryCode || subcategories.isLoading}
          invalid={!!errors.subCategoryCode}
          onChange={(e) => set("subCategoryCode", e.target.value)}
        />
      </FormField>

      <div className="flex gap-2">
        <Button type="submit" loading={submitting}>
          {submitLabel}
        </Button>
        <ButtonLink href={cancelHref} variant="secondary">
          Cancelar
        </ButtonLink>
      </div>
    </form>
  );
}
