import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  useListLabels,
  getListLabelsQueryKey,
  useCreateLabel,
  useDeleteLabel,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Plus, Trash2, Tag } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const PRESET_COLORS = [
  "#ef4444", "#f97316", "#f59e0b", "#10b981",
  "#06b6d4", "#6366f1", "#8b5cf6", "#ec4899",
  "#64748b", "#0ea5e9", "#22c55e", "#dc2626",
];

const schema = z.object({
  name: z.string().min(1, "Name required"),
  color: z.string().min(1, "Color required"),
});
type FormValues = z.infer<typeof schema>;

export default function Settings() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: labels, isLoading } = useListLabels({
    query: { queryKey: getListLabelsQueryKey() },
  });

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", color: "#6366f1" },
  });

  const selectedColor = form.watch("color");

  const createLabel = useCreateLabel({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListLabelsQueryKey() });
        toast({ title: "Label created" });
        form.reset({ name: "", color: "#6366f1" });
      },
      onError: () => toast({ title: "Failed to create label", variant: "destructive" }),
    },
  });

  const deleteLabel = useDeleteLabel({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListLabelsQueryKey() });
        toast({ title: "Label deleted" });
      },
    },
  });

  const onSubmit = (values: FormValues) => {
    createLabel.mutate({ data: values });
  };

  return (
    <div className="p-6 max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Manage your workspace configuration.</p>
      </div>

      {/* Labels Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Tag className="w-4 h-4" /> Labels
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          {isLoading ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => <Skeleton key={i} className="h-10 w-full" />)}
            </div>
          ) : labels?.length === 0 ? (
            <p className="text-sm text-muted-foreground">No labels yet. Create your first one below.</p>
          ) : (
            <div className="space-y-2">
              {labels?.map((label) => (
                <div key={label.id} className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-muted/20 border border-border" data-testid={`label-${label.id}`}>
                  <div className="flex items-center gap-2.5">
                    <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: label.color }} />
                    <span className="text-sm font-medium">{label.name}</span>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-muted-foreground hover:text-destructive"
                    onClick={() => deleteLabel.mutate({ id: label.id })}
                    data-testid={`button-delete-label-${label.id}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          )}

          {/* Create label form */}
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3 pt-2 border-t border-border">
              <p className="text-sm font-medium">New Label</p>
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs text-muted-foreground">Label Name</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. bug, feature, design..." {...field} data-testid="input-label-name" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="color"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs text-muted-foreground">Color</FormLabel>
                    <div className="flex flex-wrap gap-2 mt-1">
                      {PRESET_COLORS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          className={`w-6 h-6 rounded-full border-2 transition-all ${
                            field.value === c ? "border-white scale-110" : "border-transparent hover:scale-105"
                          }`}
                          style={{ backgroundColor: c }}
                          onClick={() => field.onChange(c)}
                          data-testid={`label-color-${c.replace("#", "")}`}
                        />
                      ))}
                      <input
                        type="color"
                        value={field.value}
                        onChange={(e) => field.onChange(e.target.value)}
                        className="w-6 h-6 rounded-full cursor-pointer border-0 p-0 bg-transparent"
                        title="Custom color"
                      />
                    </div>
                    <div className="flex items-center gap-2 mt-2">
                      <div className="w-4 h-4 rounded-full shrink-0" style={{ backgroundColor: selectedColor }} />
                      <span className="text-xs text-muted-foreground">{selectedColor}</span>
                    </div>
                  </FormItem>
                )}
              />
              <Button
                type="submit"
                size="sm"
                disabled={createLabel.isPending}
                style={{ backgroundColor: selectedColor }}
                data-testid="button-create-label"
              >
                <Plus className="w-4 h-4 mr-1.5" />
                {createLabel.isPending ? "Creating..." : "Create Label"}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>

      {/* App Info */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">About Taskflow</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Taskflow is a feature-rich project management application for focused teams.
          </p>
          <p className="text-xs text-muted-foreground mt-2">Version 1.0.0</p>
        </CardContent>
      </Card>
    </div>
  );
}
