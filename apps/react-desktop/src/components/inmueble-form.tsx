import { ApiEndpoints } from "@/lib/api";
import { inmuebleInputSchema, validarInmueble, type InmuebleInput, type InmuebleFormState, type Upload } from "@shared/schemas";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Modal } from "./modal";
import { PlusSignIcon, UploadIcon, XIcon, ImageIcon } from "./icons";
import { useToast } from "@/lib/toast-context";
import { failure, success, type Result } from "@/lib/result";
import { NumericInput } from "./numeric-input";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { Field, Input, Select, Textarea } from "./ui/input";
import { EmptyState } from "./ui/empty-state";
import { GallerySkeleton } from "./ui/skeleton";
import { Spinner } from "./ui/spinner";

const TIPOS = ["casa", "terreno", "otro"];
const TIPOS_ASENTAMIENTO = ["Colonia", "Fraccionamiento", "Ejido", "Ranchería", "Zona industrial"];

// "piscina, jardín , cerca de escuela" → ["piscina", "jardín", "cerca de escuela"]
// (se muestran como texto separado por comas, se mandan como array; sin duplicados)
function parseKeywordsInput(raw: string): string[] {
    return [...new Set(
        raw
            .split(",")
            .map((k) => k.trim())
            .filter((k) => k.length > 0),
    )];
}

const EmptyInmuebleInput: InmuebleFormState = {
    visibility: "public", tipo: "casa", contrato: "venta", area00: 0, precio00: 0,
    estado: "", municipio: "", codigo_postal: "", asentamiento: "",
    tipo_asentamiento: "", num_exterior: "", num_interior: undefined,
    keywords: [],
    publicacion: { portada: 0, titulo: "", descripcion: "", contacto: { nombre: "" }, carrusel: [], },
    metros_construidos00: undefined,
    num_areas: undefined,
    num_recamaras: undefined,
    num_banos: undefined,
    num_cocheras: undefined,
    num_piscinas: undefined,
    regimen_propiedad: undefined,
    uso_suelo: undefined,
    metros_frente00: undefined,
    metros_fondo00: undefined,
};

function FormSection({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="space-y-3">
            <h3 className="border-b border-border pb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-subtle">
                {title}
            </h3>
            {children}
        </section>
    );
}

function ImageModal({
    onClose,
    onPickImage,
    showModal,
}: {
    onClose: () => void;
    onPickImage: (id: number | bigint) => void;
    showModal: boolean;
}) {
    const { toast } = useToast();
    const [isDragging, setIsDragging] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [uploads, setUploads] = useState<Upload[]>([]);
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);

    const fetchApiUploads = async () => {
        setLoading(true);
        const data = await ApiEndpoints.v1.uploads.list();
        setLoading(false);
        if (!data.isSuccess) {
            toast({
                variant: "error",
                message: data.error.message,
                description: "Error al cargar las imágenes",
            })
        } else {
            setUploads(data.value);
        }
    };

    useEffect(() => {
        let cancelled = false;

        const fetchInitialUploads = async () => {
            const data = await ApiEndpoints.v1.uploads.list();
            if (cancelled) return;
            setLoading(false);
            if (!data.isSuccess) {
                toast({
                    variant: "error",
                    message: data.error.message,
                    description: "Error al cargar las imágenes",
                });
            } else {
                setUploads(data.value);
            }
        };

        void fetchInitialUploads();
        return () => {
            cancelled = true;
        };
    }, [toast]);

    const handleFiles = async (files: FileList | null) => {
        if (!files || files.length === 0) return;
        const file = files[0];
        if (!file.type.startsWith("image/")) {
            toast({
                variant: "warning",
                message: "Archivo no compatible",
                description: "Selecciona una imagen (JPG, PNG, WebP…).",
            });
            return;
        }

        setUploading(true);
        const uploadResult = await ApiEndpoints.v1.uploads.new(file);
        setUploading(false);
        if (!uploadResult.isSuccess) {
            toast({
                variant: "error",
                description: "Error al subir la imagen",
                message: uploadResult.error.message,
            });
            return;
        }
        toast({
            variant: "success",
            description: "Éxito",
            message: "La imagen se subió con éxito."
        });
        fetchApiUploads();
    };

    const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(true);
    };

    const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
    };

    const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
        handleFiles(e.dataTransfer.files);
    };

    return (
        <Modal onClose={onClose} showModal={showModal} size="lg">
            <div className="space-y-5 p-4 sm:p-5">
                <div>
                    <h2 className="text-lg font-semibold text-foreground">Seleccionar imagen</h2>
                    <p className="mt-0.5 text-sm text-muted">
                        Sube un archivo nuevo o elige uno de la galería.
                    </p>
                </div>

                <div
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            fileInputRef.current?.click();
                        }
                    }}
                    className={cn(
                        "relative cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition-colors",
                        isDragging
                            ? "border-primary bg-primary-soft"
                            : "border-border hover:border-border-strong hover:bg-surface-muted/60",
                    )}
                >
                    {uploading ? (
                        <div className="flex flex-col items-center gap-2 py-3 text-muted">
                            <Spinner size="md" className="text-primary" />
                            <p className="text-sm">Subiendo imagen…</p>
                        </div>
                    ) : (
                        <>
                            <UploadIcon
                                size={40}
                                className={cn("mx-auto", isDragging ? "text-primary" : "text-subtle")}
                            />
                            <p className="mt-2 text-sm font-medium text-foreground">
                                {isDragging ? "Suelta el archivo aquí" : "Subir archivo"}
                            </p>
                            <p className="mt-0.5 text-xs text-muted">
                                Arrastra una imagen o haz clic para seleccionar
                            </p>
                        </>
                    )}
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleFiles(e.target.files)}
                    />
                </div>

                <div className="space-y-3">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-subtle">
                        Galería
                    </p>
                    {loading ? (
                        <GallerySkeleton count={10} />
                    ) : uploads.length === 0 ? (
                        <EmptyState
                            icon={<ImageIcon size={22} />}
                            title="Todavía no hay imágenes"
                            description="Sube la primera imagen para usarla en tus publicaciones."
                            className="py-8"
                        />
                    ) : (
                        <div className="scrollbar-thin grid max-h-[45vh] grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-4 md:grid-cols-5">
                            {uploads.map((item) => (
                                <button
                                    key={String(item.id)}
                                    type="button"
                                    onClick={() => onPickImage(item.id)}
                                    className="group relative aspect-square overflow-hidden rounded-lg border border-border bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                    aria-label={`Seleccionar imagen ${item.id}`}
                                >
                                    <img
                                        src={`/api/v1/uploads/${item.id}`}
                                        alt=""
                                        loading="lazy"
                                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                    />
                                    <span className="absolute inset-0 bg-primary/0 transition-colors group-hover:bg-primary/15" />
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </Modal>
    );
}

export function InmuebleForm({
    formTitle,
    inmuebleData = EmptyInmuebleInput,
    onGuardar,
    onCancelar,
    className = "",
}: {
    formTitle: string,
    inmuebleData?: InmuebleFormState,
    onGuardar: { (data: InmuebleInput): void },
    onCancelar: { (): void },
    className?: string,
}) {
    const [form, setForm] = useState<InmuebleFormState>(inmuebleData);
    // Las keywords se editan como texto separado por comas y se parsean al guardar.
    const [keywordsInput, setKeywordsInput] = useState((inmuebleData.keywords ?? []).join(", "));
    const [showImagePickModal, setShowImagePickModal] = useState(false);
    const [imagePickCallback, setImagePickCallback] = useState<{ (id: number | bigint): void }>(() => () => { });
    const { toast } = useToast();

    const pickPortadaImg = () => {
        setImagePickCallback(() => (id: number | bigint) => {
            setForm((prev) => ({
                ...prev,
                publicacion: {
                    ...prev.publicacion,
                    portada: id,
                },
            }));
            setShowImagePickModal(false);
        });

        setShowImagePickModal(true);
    };

    const pickCarruselImg = (index: number) => {
        setImagePickCallback(() => (id: number | bigint) => {
            setForm((prev) => {
                const carrusel = [...prev.publicacion.carrusel];
                carrusel[index] = { ...carrusel[index], imagen_id: id };
                return {
                    ...prev,
                    publicacion: {
                        ...prev.publicacion,
                        carrusel,
                    },
                };
            });

            setShowImagePickModal(false);
        });

        setShowImagePickModal(true);
    };

    const validationInteger = (value: string): Result<number | undefined, Error> => {
        if (value === "") return success(undefined);
        if (value.indexOf(".") !== -1) return failure(new Error("integer can't contain a dot"));
        return success(Number(value));
    };

    const set = (
        key: keyof InmuebleFormState,
        parseFn?: { (data: string): Result<unknown, Error> },
    ) => {
        return (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
            if (!parseFn) {
                setForm((prev) => ({ ...prev, [key]: e.target.value }));
                return;
            }

            const validationResult = parseFn(e.target.value);
            if (validationResult.isSuccess) {
                setForm((prev) => ({ ...prev, [key]: validationResult.value }));
            }
        };
    };

    const setDecimal = (
        key: keyof InmuebleFormState,
        nullFallback: number | undefined = 0,
    ) => {
        return (value: number | null) => {
            setForm((prev) => ({
                ...prev,
                [key]: value !== null ? Math.round(value * 100) : nullFallback,
            }));
        };
    };

    const setPublicacion = <K extends keyof InmuebleFormState["publicacion"]>(
        key: K,
        callback?: (data: string) => boolean,
    ) => {
        return (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
            const value = e.target.value;
            if (callback && !callback(value)) return;
            setForm((prev) => ({
                ...prev,
                publicacion: {
                    ...prev.publicacion,
                    [key]: value,
                },
            }));
        };
    };

    const setContacto = <K extends keyof InmuebleFormState["publicacion"]["contacto"]>(
        key: K,
        callback?: (data: string) => boolean,
    ) => {
        return (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
            const value = e.target.value;
            if (callback && !callback(value)) return;

            setForm((prev) => {
                const contacto = {
                    ...prev.publicacion.contacto,
                    [key]: value,
                };
                return ({
                    ...prev,
                    publicacion: {
                        ...prev.publicacion,
                        contacto,
                    },
                });
            });
        };
    };

    const setCarruselImagen = (
        index: number,
        key: keyof InmuebleFormState["publicacion"]["carrusel"][number]
    ) => {
        return (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
            const value = e.target.value;

            setForm((prev) => {
                const carrusel = [...prev.publicacion.carrusel];
                carrusel[index] = { ...carrusel[index], [key]: value };
                return {
                    ...prev,
                    publicacion: {
                        ...prev.publicacion,
                        carrusel,
                    },
                };
            });
        };
    };

    const pushCarruselImagen = () => {
        setForm((prev) => {
            const carrusel = [...prev.publicacion.carrusel];
            carrusel.push({ imagen_id: 0, caption: "" });
            return {
                ...prev,
                publicacion: {
                    ...prev.publicacion,
                    carrusel,
                },
            };
        });
    };

    const deleteCarruselImagen = (index: number) => {
        setForm((prev) => {
            const carrusel = [...prev.publicacion.carrusel];
            carrusel.splice(index, 1);
            return {
                ...prev,
                publicacion: {
                    ...prev.publicacion,
                    carrusel,
                },
            };
        });
    }

    const handleGuardar = () => {
        const cleaned: InmuebleFormState & Record<string, unknown> = {
            ...form,
            keywords: parseKeywordsInput(keywordsInput),
        };
        for (const key of Object.keys(cleaned)) {
            if (cleaned[key] === null) cleaned[key] = undefined;
        }
        const result = inmuebleInputSchema.safeParse(cleaned);
        if (!result.success) {
            const errors = validarInmueble(cleaned);
            for (const key in errors) {
                const msg = errors[key as keyof typeof errors] || "";
                toast({
                    variant: "error",
                    message: key,
                    description: msg,
                });
            }
            return;
        }

        onGuardar(result.data);
    };

    const handleCancel = () => {
        setForm(inmuebleData);
        onCancelar();
    };

    return (
        <>
            <Card className={cn("p-5 sm:p-6", className)}>
                <div className="mb-6">
                    <h2 className="font-display text-xl font-semibold tracking-tight text-foreground">
                        {formTitle}
                    </h2>
                    <p className="mt-1 text-sm text-muted">
                        Completa la información del inmueble. Los campos marcados como opcionales
                        pueden dejarse vacíos.
                    </p>
                </div>

                <div className="flex flex-col gap-7">
                    {/* Información general */}
                    <FormSection title="Información general">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                            <Field label="Tipo">
                                <Select value={form.tipo} onChange={set("tipo")}>
                                    {TIPOS.map((t) => <option key={t} value={t}>{t}</option>)}
                                </Select>
                            </Field>
                            <Field label="Contrato">
                                <Select value={form.contrato} onChange={set("contrato")}>
                                    <option value="venta">venta</option>
                                    <option value="renta">renta</option>
                                </Select>
                            </Field>
                            <Field label="Visibilidad">
                                <Select value={form.visibility} onChange={set("visibility")}>
                                    <option value="public">Público</option>
                                    <option value="private">Privado</option>
                                </Select>
                            </Field>
                        </div>
                    </FormSection>

                    {/* Características */}
                    <FormSection title="Características">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <Field label="Área (m²)">
                                <NumericInput
                                    value={form.area00 / 100}
                                    onChange={setDecimal("area00")}
                                    placeholder="0"
                                />
                            </Field>
                            <Field label="Precio (MXN)">
                                <NumericInput
                                    value={form.precio00 / 100}
                                    onChange={setDecimal("precio00")}
                                    placeholder="0"
                                />
                            </Field>
                        </div>
                    </FormSection>

                    {/* Ubicación */}
                    <FormSection title="Ubicación">
                        <div className="flex flex-col gap-4">
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <Field label="Estado">
                                    <Input type="text" placeholder="Ej. Oaxaca" value={form.estado} onChange={set("estado")} />
                                </Field>
                                <Field label="Municipio">
                                    <Input type="text" placeholder="Ej. Oaxaca de Juárez" value={form.municipio} onChange={set("municipio")} />
                                </Field>
                            </div>
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                                <Field label="Código postal">
                                    <Input type="text" placeholder="00000" maxLength={5} value={form.codigo_postal} onChange={set("codigo_postal")} />
                                </Field>
                                <Field label="Asentamiento" className="sm:col-span-2">
                                    <Input type="text" placeholder="Nombre del asentamiento" value={form.asentamiento} onChange={set("asentamiento")} />
                                </Field>
                            </div>
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                                <Field label="Tipo de asentamiento">
                                    <Select value={form.tipo_asentamiento} onChange={set("tipo_asentamiento")}>
                                        <option value="">Selecciona</option>
                                        {TIPOS_ASENTAMIENTO.map((t) => <option key={t} value={t}>{t}</option>)}
                                    </Select>
                                </Field>
                                <Field label="Núm. exterior">
                                    <Input type="text" placeholder="Ej. 14" value={form.num_exterior} onChange={set("num_exterior")} />
                                </Field>
                                <Field label="Núm. interior">
                                    <Input type="text" placeholder="Opcional" value={form.num_interior ?? ""} onChange={set("num_interior")} />
                                </Field>
                            </div>
                        </div>
                    </FormSection>

                    {/* Fields de "casa" y "terreno" */}
                    {form.tipo === "casa" ? (
                        <FormSection title="Datos de la casa">
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                <Field label="Metros construidos">
                                    <NumericInput
                                        value={form.metros_construidos00 != null ? form.metros_construidos00 / 100 : null}
                                        onChange={setDecimal("metros_construidos00", undefined)}
                                        placeholder="0"
                                    />
                                </Field>
                                <Field label="Núm. áreas">
                                    <Input type="number" step={1} min={0} placeholder="0" value={form.num_areas || ""} onChange={set("num_areas", validationInteger)} />
                                </Field>
                                <Field label="Núm. recámaras">
                                    <Input type="number" step={1} min={0} placeholder="0" value={form.num_recamaras || ""} onChange={set("num_recamaras", validationInteger)} />
                                </Field>
                                <Field label="Núm. baños">
                                    <Input type="number" step={1} min={0} placeholder="0" value={form.num_banos || ""} onChange={set("num_banos", validationInteger)} />
                                </Field>
                                <Field label="Núm. cocheras">
                                    <Input type="number" step={1} min={0} placeholder="0" value={form.num_cocheras || ""} onChange={set("num_cocheras", validationInteger)} />
                                </Field>
                                <Field label="Núm. piscinas">
                                    <Input type="number" step={1} min={0} placeholder="0" value={form.num_piscinas || ""} onChange={set("num_piscinas", validationInteger)} />
                                </Field>
                            </div>
                        </FormSection>
                    ) : form.tipo === "terreno" ? (
                        <FormSection title="Datos del terreno">
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                <Field label="Régimen de propiedad">
                                    <Input type="text" placeholder="Ej. Privada" value={form.regimen_propiedad || ""} onChange={set("regimen_propiedad")} />
                                </Field>
                                <Field label="Uso del suelo">
                                    <Input type="text" placeholder="Ej. Habitacional" value={form.uso_suelo || ""} onChange={set("uso_suelo")} />
                                </Field>
                                <Field label="Metros de frente">
                                    <NumericInput
                                        value={form.metros_frente00 != null ? form.metros_frente00 / 100 : null}
                                        onChange={setDecimal("metros_frente00", undefined)}
                                        placeholder="0"
                                    />
                                </Field>
                                <Field label="Metros de fondo">
                                    <NumericInput
                                        value={form.metros_fondo00 != null ? form.metros_fondo00 / 100 : null}
                                        onChange={setDecimal("metros_fondo00", undefined)}
                                        placeholder="0"
                                    />
                                </Field>
                            </div>
                        </FormSection>
                    ) : null}

                    <FormSection title="Publicación">
                        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                            <Field label="Título">
                                <Input type="text" placeholder="Propiedad a la venta" value={form.publicacion.titulo || ""} onChange={setPublicacion("titulo")} />
                            </Field>
                            <Field label="Descripción" className="lg:col-span-2">
                                <Textarea
                                    value={form.publicacion.descripcion}
                                    onChange={setPublicacion("descripcion")}
                                    placeholder="Describe los puntos más atractivos de la propiedad…"
                                />
                            </Field>

                            <Field label="Keywords de búsqueda" className="lg:col-span-3">
                                <Input
                                    type="text"
                                    placeholder="p.ej. piscina, jardín, cerca de escuela (separadas por comas)"
                                    value={keywordsInput}
                                    onChange={(e) => setKeywordsInput(e.target.value)}
                                />
                            </Field>

                            <div className="lg:col-span-2">
                                <Field label="Portada">
                                    {form.publicacion.portada ? (
                                        <div className="flex items-start gap-3">
                                            <button
                                                type="button"
                                                onClick={pickPortadaImg}
                                                className="group relative size-28 overflow-hidden rounded-lg border border-border bg-surface-muted"
                                            >
                                                <img
                                                    src={`/api/v1/uploads/${form.publicacion.portada}`}
                                                    alt="Portada del inmueble"
                                                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                                />
                                                <span className="absolute inset-0 bg-primary/0 transition-colors group-hover:bg-primary/15" />
                                            </button>
                                            <Button
                                                variant="ghostDanger"
                                                size="icon"
                                                onClick={() => {
                                                    setForm((prev) => ({
                                                        ...prev,
                                                        publicacion: {
                                                            ...prev.publicacion,
                                                            portada: 0,
                                                        },
                                                    }));
                                                }}
                                                aria-label="Quitar portada"
                                            >
                                                <XIcon size={18} />
                                            </Button>
                                        </div>
                                    ) : (
                                        <Button
                                            variant="outline"
                                            leftIcon={<ImageIcon size={17} />}
                                            onClick={pickPortadaImg}
                                        >
                                            Seleccionar imagen
                                        </Button>
                                    )}
                                </Field>
                            </div>
                        </div>
                    </FormSection>

                    <FormSection title="Galería del inmueble">
                        <div className="space-y-3">
                            {form.publicacion.carrusel.map((item, index) => (
                                <div
                                    key={index}
                                    className="flex flex-col gap-3 rounded-lg border border-border bg-surface-muted/40 p-3 sm:flex-row sm:items-start"
                                >
                                    <Field label={`Imagen ${index + 1}`} className="sm:w-36 sm:shrink-0">
                                        {item.imagen_id ? (
                                            <button
                                                type="button"
                                                onClick={() => pickCarruselImg(index)}
                                                className="group relative size-28 overflow-hidden rounded-lg border border-border bg-surface-muted"
                                            >
                                                <img
                                                    src={`/api/v1/uploads/${item.imagen_id}`}
                                                    alt=""
                                                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                                />
                                                <span className="absolute inset-0 bg-primary/0 transition-colors group-hover:bg-primary/15" />
                                            </button>
                                        ) : (
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                leftIcon={<ImageIcon size={15} />}
                                                onClick={() => pickCarruselImg(index)}
                                            >
                                                Seleccionar
                                            </Button>
                                        )}
                                    </Field>
                                    <Field label="Descripción" className="flex-1">
                                        <Textarea
                                            rows={3}
                                            value={item.caption}
                                            onChange={setCarruselImagen(index, "caption")}
                                            placeholder="Texto que acompaña a la imagen…"
                                        />
                                    </Field>
                                    <div className="self-end sm:self-start sm:pt-6">
                                        <Button
                                            variant="ghostDanger"
                                            size="icon"
                                            onClick={() => deleteCarruselImagen(index)}
                                            aria-label={`Eliminar imagen ${index + 1}`}
                                        >
                                            <XIcon size={18} />
                                        </Button>
                                    </div>
                                </div>
                            ))}
                            <Button
                                variant="secondary"
                                leftIcon={<PlusSignIcon size={17} />}
                                onClick={pushCarruselImagen}
                            >
                                Agregar imagen
                            </Button>
                        </div>
                    </FormSection>

                    <FormSection title="Contacto">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            <Field label="Nombre">
                                <Input type="text" placeholder="" value={form.publicacion.contacto.nombre || ""} onChange={setContacto("nombre")} />
                            </Field>
                            <Field label="Email">
                                <Input type="email" placeholder="" value={form.publicacion.contacto.email || ""} onChange={setContacto("email")} />
                            </Field>
                            <Field label="Teléfono">
                                <Input type="tel" placeholder="" value={form.publicacion.contacto.telefono || ""} onChange={setContacto("telefono")} />
                            </Field>
                        </div>
                    </FormSection>
                </div>

                <div className="mt-7 flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
                    <Button variant="secondary" onClick={handleCancel}>
                        Cancelar
                    </Button>
                    <Button
                        variant={form.visibility === "public" ? "success" : "primary"}
                        onClick={handleGuardar}
                    >
                        {form.visibility === "public" ? "Publicar cambios" : "Guardar cambios"}
                    </Button>
                </div>
            </Card>

            <ImageModal
                onClose={() => setShowImagePickModal(false)}
                onPickImage={imagePickCallback}
                showModal={showImagePickModal}
            />
        </>
    );
}
