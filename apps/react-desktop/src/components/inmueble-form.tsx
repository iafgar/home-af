import { ApiEndpoints } from "@/lib/api";
import { inmuebleInputSchema, validarInmueble, type InmuebleInput, type InmuebleFormState, type Upload } from "@shared/schemas";
import { useEffect, useRef, useState } from "react";
import { Modal } from "./modal";
import { PlusSignIcon, UploadIcon, XIcon } from "./icons";
import { useToast } from "./toast";
import LoadingSpinner from "./loading-spinner";
import { failure, success, type Result } from "@/lib/result";
import { NumericInput } from "./numeric-input";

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

export const EmptyInmuebleInput: InmuebleFormState = {
    status: "public", tipo: "casa", contrato: "venta", area00: 0, precio00: 0,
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

function ImageModal({
    onClose,
    // onSelectUpload,
    onPickImage,
    showModal,
}: {
    onClose: { (): void },
    // onSelectUpload: { (id: string): void },
    onPickImage: { (id: number | bigint): void },
    // onUploadImage: { (files: File): void },
    showModal: boolean
}) {
    const { toast } = useToast();
    const [isDragging, setIsDragging] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [uploads, setUploads] = useState<Upload[]>([]);
    const [loading, setLoading] = useState(false);
    const fetchApiUploads = async () => {
        setLoading(true);
        const data = await ApiEndpoints.v1.uploads.list();
        setLoading(false);
        if (!data.isSuccess) {
            toast({
                variant: "error",
                message: data.error.message,
                description: "Error al cargar las imagenes",
            })
        } else {
            setUploads(data.value);
        }
    };

    useEffect(() => {
        fetchApiUploads();
    }, []);

    const handleFiles = async (files: FileList | null) => {
        if (!files || files.length === 0) return;
        const file = files[0];
        const uploadResult = await ApiEndpoints.v1.uploads.new(file);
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

    const handleClick = () => {
        fileInputRef.current?.click();
    };

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        handleFiles(e.target.files);
    };

    return (
        <Modal onClose={onClose} showModal={showModal} className="">
            <div className="p-2">
                <div className="pb-2 border-b border-border-light mb-3">
                    {loading
                        ? (
                            <LoadingSpinner className="mx-auto" />
                        ) : (

                            <div
                                onDragOver={handleDragOver}
                                onDragLeave={handleDragLeave}
                                onDrop={handleDrop}
                                onClick={handleClick}
                                className={`border-dashed border-2 p-4 cursor-pointer transition-colors duration-200 ${isDragging
                                    ? "border-blue-400 bg-blue-50"
                                    : "border-stone-300 hover:border-stone-400 hover:bg-stone-50"
                                    }`}
                            >
                                <h2 className="text-lg font-semibold uppercase text-stone-400 text-center pb-4">
                                    {isDragging ? "Suelta el archivo aquí" : "Subir archivo"}
                                </h2>
                                <UploadIcon
                                    size="64"
                                    color={isDragging ? "#60a5fa" : "gray"}
                                    className="mx-auto transition-colors duration-200"
                                />
                                <p className="text-center text-sm text-stone-400 mt-2">
                                    Arrastra un archivo o haz clic para seleccionar
                                </p>
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    className="hidden"
                                    onChange={handleInputChange}
                                />
                            </div>
                        )}
                </div>
                <div className="grid gap-4">
                    <p className="text-lg text-stone-500 text-center">Seleccionar archivo</p>
                    <div className="grid grid-cols-5 lg:grid-cols-10">
                        {uploads.map((item) => (
                            <div
                                key={item.id}
                                className="bg-stone-300 m-1 cursor-pointer hover:opacity-80 transition-opacity"
                                onClick={() => onPickImage(item.id)}
                            // onClick={() => console.log(onPickImage)}
                            >
                                <img
                                    src={`/api/v1/uploads/${item.id}`}
                                    alt=""
                                    className="w-32 h-32 object-cover border border-3 border-stone-600/30 rounded-sm"
                                />
                            </div>
                        ))}
                    </div>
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
    // const [imageIndex, setImageIndex] = useState<number | bigint | null>(null);
    const [imagePickCallback, setImagePickCallback] = useState<{ (id: number | bigint): void }>(() => console.log);
    const { toast } = useToast();

    const pickPortadaImg = () => {
        // update image pick callback
        setImagePickCallback(() => (id: number | bigint) => {
            // update portada img
            setForm((prev) => {
                return {
                    ...prev,
                    publicacion: {
                        ...prev.publicacion,
                        portada: id,
                    },
                };
            });

            // close modal
            setShowImagePickModal(false);
        });

        // open modal
        setShowImagePickModal(true);
    };

    const pickCarruselImg = (index: number) => {
        // update image pick callback
        setImagePickCallback(() => (id: number | bigint) => {
            // update carrusel img at index
            setForm((prev) => {
                const carrusel = [...prev.publicacion.carrusel];
                carrusel[index] = { ...carrusel[index], ["imagen_id"]: id, };
                return {
                    ...prev,
                    publicacion: {
                        ...prev.publicacion,
                        carrusel,
                    },
                };
            });

            // close modal
            setShowImagePickModal(false);
        });

        // open modal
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
            console.log(validationResult);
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
        const cleaned = { ...form, keywords: parseKeywordsInput(keywordsInput) };
        for (const key of Object.keys(cleaned) as (keyof typeof cleaned)[]) {
            if (cleaned[key] === null) (cleaned as any)[key] = undefined;
        }
        const result = inmuebleInputSchema.safeParse(cleaned);
        if (!result.success) {
            const errors = validarInmueble(cleaned);
            console.warn("Errores de validación:", errors);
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
            <div className={`p-4 bg-white border border-border-light rounded-lg shadow-sm ${className}`} >
                <p className="text-lg font-medium text-text mb-5">{formTitle}</p>

                <div className="flex flex-col gap-5">
                    {/* Información general */}
                    <section>
                        <p className="text-[11px] font-medium uppercase tracking-widest text-text-tertiary pb-2 border-b border-stone-100 mb-3">
                            Información general
                        </p>
                        <div className="grid grid-cols-2 gap-3">
                            <Field label="Tipo">
                                <select value={form.tipo} onChange={set("tipo")} className={selectCls}>
                                    {TIPOS.map((t) => <option key={t} value={t}>{t}</option>)}
                                </select>
                            </Field>
                            <Field label="Contrato">
                                <select value={form.contrato} onChange={set("contrato")} className={selectCls}>
                                    <option value="venta">venta</option>
                                    <option value="renta">renta</option>
                                </select>
                            </Field>
                        </div>
                    </section>

                    {/* Características */}
                    <section>
                        <p className="text-[11px] font-medium uppercase tracking-widest text-text-tertiary pb-2 border-b border-border-light mb-3">
                            Características
                        </p>
                        <div className="grid grid-cols-2 gap-3">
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
                    </section>

                    {/* Ubicación */}
                    <section>
                        <p className="text-[11px] font-medium uppercase tracking-widest text-text-tertiary pb-2 border-b border-border-light mb-3">
                            Ubicación
                        </p>
                        <div className="flex flex-col gap-3">
                            <div className="grid grid-cols-2 gap-3">
                                <Field label="Estado">
                                    <input type="text" placeholder="Ej. Oaxaca" value={form.estado} onChange={set("estado")} className={inputCls} />
                                </Field>
                                <Field label="Municipio">
                                    <input type="text" placeholder="Ej. Oaxaca de Juárez" value={form.municipio} onChange={set("municipio")} className={inputCls} />
                                </Field>
                            </div>
                            <div className="grid grid-cols-3 gap-3">
                                <Field label="Código postal">
                                    <input type="text" placeholder="00000" maxLength={5} value={form.codigo_postal} onChange={set("codigo_postal")} className={inputCls} />
                                </Field>
                                <div className="col-span-2">
                                    <Field label="Asentamiento">
                                        <input type="text" placeholder="Nombre del asentamiento" value={form.asentamiento} onChange={set("asentamiento")} className={inputCls} />
                                    </Field>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <Field label="Tipo de asentamiento">
                                    <select value={form.tipo_asentamiento} onChange={set("tipo_asentamiento")} className={selectCls}>
                                        <option value="">Selecciona</option>
                                        {TIPOS_ASENTAMIENTO.map((t) => <option key={t} value={t}>{t}</option>)}
                                    </select>
                                </Field>
                                <div className="grid grid-cols-2 gap-3">
                                    <Field label="Núm. exterior">
                                        <input type="text" placeholder="Ej. 14" value={form.num_exterior} onChange={set("num_exterior")} className={inputCls} />
                                    </Field>
                                    <Field label="Núm. interior">
                                        <input type="text" placeholder="Opcional" value={form.num_interior ?? ""} onChange={set("num_interior")} className={inputCls} />
                                    </Field>
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* Fields de "casa" y "terreno" */}
                    <>
                        {form.tipo === "casa"
                            ? (
                                <section>
                                    <p className="text-[11px] font-medium uppercase tracking-widest text-text-tertiary pb-2 border-b border-border-light mb-3">
                                        Datos de la casa
                                    </p>
                                    <div className="flex flex-col gap-3">
                                        <div className="grid grid-cols-3 gap-3">
                                            <Field label="Metros Construidos">
                                                <NumericInput
                                                    value={form.metros_construidos00 != null ? form.metros_construidos00 / 100 : null}
                                                    onChange={setDecimal("metros_construidos00", undefined)}
                                                    placeholder="0"
                                                />
                                            </Field>
                                            <Field label="Núm. áreas">
                                                <input type="number" step={1} min={0} placeholder="0" value={form.num_areas || ""} onChange={set("num_areas", validationInteger)} className={inputCls} />
                                            </Field>
                                            <Field label="Núm. recámaras">
                                                <input type="number" step={1} min={0} placeholder="0" value={form.num_recamaras || ""} onChange={set("num_recamaras", validationInteger)} className={inputCls} />
                                            </Field>
                                            <Field label="Núm. baños">
                                                <input type="number" step={1} min={0} placeholder="0" value={form.num_banos || ""} onChange={set("num_banos", validationInteger)} className={inputCls} />
                                            </Field>
                                            <Field label="Núm. cocheras">
                                                <input type="number" step={1} min={0} placeholder="0" value={form.num_cocheras || ""} onChange={set("num_cocheras", validationInteger)} className={inputCls} />
                                            </Field>
                                            <Field label="Núm. piscinas">
                                                <input type="number" step={1} min={0} placeholder="0" value={form.num_piscinas || ""} onChange={set("num_piscinas", validationInteger)} className={inputCls} />
                                            </Field>
                                        </div>
                                    </div>
                                </section>
                            ) : form.tipo === "terreno"
                                ? (
                                    <section>
                                        <p className="text-[11px] font-medium uppercase tracking-widest text-text-tertiary pb-2 border-b border-border-light mb-3">
                                            Datos del terreno
                                        </p>
                                        <div className="flex flex-col gap-3">
                                            <div className="grid grid-cols-3 gap-3">
                                                <Field label="Régimen de propiedad">
                                                    <input type="text" placeholder="Ej. Privada" value={form.regimen_propiedad || ""} onChange={set("regimen_propiedad")} className={inputCls} />
                                                </Field>
                                                <Field label="Uso del suelo">
                                                    <input type="text" placeholder="Ej. Habitacional" value={form.uso_suelo || ""} onChange={set("uso_suelo")} className={inputCls} />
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
                                        </div>
                                    </section>
                                ) : (
                                    <></>
                                )
                        }
                    </>

                    <section>
                        <div className="my-4">
                            <p className="text-[11px] font-medium uppercase tracking-widest text-text-tertiary pb-2 border-b border-border-light mb-3">
                                Publicación
                            </p>
                            <div className="grid grid-cols-3 gap-3">
                                <Field label="titulo">
                                    <input type="text" placeholder={"Propiedad a la venta"} value={form.publicacion.titulo || ""} onChange={setPublicacion("titulo")} className={inputCls} />
                                </Field>
                                <Field label="descripcion" className="col-span-2">
                                    <textarea
                                        id="comentarios" name="comentarios"
                                        cols={80} rows={4}
                                        className='border rounded-md border-border-light'
                                        value={form.publicacion.descripcion}
                                        onChange={setPublicacion("descripcion")}
                                    >
                                    </textarea>
                                </Field>

                                <Field label="Keywords de búsqueda" className="col-span-3">
                                    <input
                                        type="text"
                                        placeholder={"p.ej. piscina, jardín, cerca de escuela (separadas por comas)"}
                                        value={keywordsInput}
                                        onChange={(e) => setKeywordsInput(e.target.value)}
                                        className={inputCls}
                                    />
                                </Field>

                                {form.publicacion.portada
                                    ? (
                                        <>
                                            <Field label="Portada" className="col-span-2">
                                                <div
                                                    className="bg-stone-300 m-1 cursor-pointer hover:opacity-80 transition-opacity"
                                                    onClick={pickPortadaImg}
                                                >
                                                    <img
                                                        src={`/api/v1/uploads/${form.publicacion.portada}`}
                                                        alt=""
                                                        className="w-full object-cover border border-3 border-stone-600/30 rounded-sm"
                                                    />
                                                </div>
                                            </Field>
                                            <Field label="Eliminar" className="col-span-1">
                                                <button onClick={() => {
                                                    setForm((prev) => {
                                                        return {
                                                            ...prev,
                                                            publicacion: {
                                                                ...prev.publicacion,
                                                                portada: 0,
                                                            },
                                                        };
                                                    });
                                                }} >
                                                    <XIcon color="red" />
                                                </button>
                                            </Field>
                                        </>
                                    ) : (
                                        <Field label="Portada" className="col-span-3">
                                            <button
                                                className="px-6 py-2 text-sm font-medium bg-background-dark text-text-inverse rounded-lg hover:opacity-80 active:scale-[0.98] transition-all"
                                                onClick={pickPortadaImg}
                                            >
                                                Seleccionar imagen
                                            </button>
                                        </Field>
                                    )
                                }
                            </div>
                        </div>

                        <div className="my-4">
                            <p className="text-[11px] font-medium uppercase tracking-widest text-text-tertiary pb-2 border-b border-border-light mb-3">
                                Imágenes
                            </p>
                            <div className="grid grid-cols-1 gap-3">
                                {form.publicacion.carrusel.map((item, index) => (
                                    <div key={index} className="flex items-start space-x-4">
                                        <Field label="Archivo">
                                            {item.imagen_id
                                                ? (
                                                    <div
                                                        className="bg-stone-300 m-1 cursor-pointer hover:opacity-80 transition-opacity"
                                                        onClick={() => pickCarruselImg(index)}
                                                    >
                                                        <img
                                                            src={`/api/v1/uploads/${item.imagen_id}`}
                                                            alt=""
                                                            className="w-32 h-32 object-cover border border-3 border-stone-600/30 rounded-sm"
                                                        />
                                                    </div>
                                                ) : (
                                                    <button
                                                        className="px-6 py-2 text-sm font-medium bg-background-dark text-text-inverse rounded-lg hover:opacity-80 active:scale-[0.98] transition-all"
                                                        onClick={() => pickCarruselImg(index)}
                                                    >
                                                        Seleccionar imagen
                                                    </button>
                                                )
                                            }
                                        </Field>
                                        <Field label="Descripción" >
                                            <textarea
                                                id={`imagenes-caption-${index}`} name={`imagenes-caption-${index}`}
                                                cols={40} rows={4}
                                                className='border rounded-md border-stone-200'
                                                value={item.caption}
                                                onChange={setCarruselImagen(index, "caption")}
                                            >
                                            </textarea>
                                        </Field>
                                        <Field label="Eliminar">
                                            <button onClick={() => deleteCarruselImagen(index)} >
                                                <XIcon color="red" />
                                            </button>
                                        </Field>
                                    </div>
                                ))}
                                <div className="flex items-start space-x-4">
                                    <button
                                        onClick={pushCarruselImagen}
                                        className="flex items-start gap-4 px-6 py-2 text-sm font-medium bg-background-dark text-text-inverse rounded-lg hover:opacity-80 active:scale-[0.98] transition-all"
                                    >
                                        <PlusSignIcon /> agregar imagen
                                    </button>
                                </div>
                            </div>
                        </div>
                    </section >
                </div >

                <div className="my-4">
                    <p className="text-[11px] font-medium uppercase tracking-widest text-stone-400 pb-2 border-b border-stone-100 mb-3">
                        Contacto
                    </p>
                    <div className="grid grid-cols-3 gap-3">
                        <Field label="Nombre">
                            <input type="text" placeholder="" value={form.publicacion.contacto.nombre || ""} onChange={setContacto("nombre")} className={inputCls} />
                        </Field>
                        <Field label="Email">
                            <input type="email" placeholder="" value={form.publicacion.contacto.email || ""} onChange={setContacto("email")} className={inputCls} />
                        </Field>
                        <Field label="Teléfono">
                            <input type="textu" placeholder="" value={form.publicacion.contacto.telefono || ""} onChange={setContacto("telefono")} className={inputCls} />
                        </Field>
                    </div>
                </div>

                {/* Acciones */}
                < div className="flex justify-end gap-2 mt-5 pt-4 border-t border-stone-100" >
                    <button onClick={handleCancel} className="px-6 py-2 text-sm text-stone-500 border border-stone-200 rounded-lg hover:bg-stone-50 transition-colors">
                        Cancelar
                    </button>
                    <button onClick={handleGuardar} className="px-6 py-2 text-sm font-medium bg-background-dark text-text-inverse rounded-lg hover:opacity-80 active:scale-[0.98] transition-all">
                        Guardar
                    </button>
                </div >
            </div >

            <ImageModal
                onClose={() => setShowImagePickModal(false)}
                onPickImage={imagePickCallback}
                // onUploadImage={ }
                showModal={showImagePickModal}
            />
        </>
    );
}

function Field({ label, children, className }: { label: string, children: React.ReactNode, className?: string }) {
    return (
        <div className={`flex flex-col gap-1 ${className}`}>
            <label className="text-xs text-stone-400">{label}</label>
            {children}
        </div>
    );
}

const inputCls = "h-9 px-3 text-sm border border-stone-200 rounded-lg bg-white text-text outline-none focus:border-stone-400 focus:ring-2 focus:ring-stone-100 transition-all";
const selectCls = inputCls;