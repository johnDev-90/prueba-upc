import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useDeleteProduct } from "@/lib/queries";
import type { Product } from "@/types/product";

interface DeleteProductDialogProps {
  product: Product | null;
  onClose: () => void;
  onDeleted?: () => void;
}

/** Confirmación de eliminación; abierto mientras `product` no sea null. */
export function DeleteProductDialog({ product, onClose, onDeleted }: DeleteProductDialogProps) {
  const deleteProduct = useDeleteProduct();
  const error = deleteProduct.error?.message;

  return (
    <ConfirmDialog
      open={product !== null}
      title="Eliminar producto"
      message={
        error
          ? `No se pudo eliminar: ${error}`
          : `¿Eliminar "${product?.upcDescription || product?.upcCode}"? Esta acción no se puede deshacer.`
      }
      confirmLabel="Eliminar"
      loading={deleteProduct.isPending}
      onCancel={() => {
        deleteProduct.reset();
        onClose();
      }}
      onConfirm={() => {
        if (!product) return;
        deleteProduct.mutate(product.id, {
          onSuccess: () => {
            onClose();
            onDeleted?.();
          },
        });
      }}
    />
  );
}
