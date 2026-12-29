import { describe, expect, it } from "vitest";
import { extractedMenuSchema, normalizeExtractedMenu } from "@/modules/merchant/ai";
import { initialPricing, sellingPrice } from "@/modules/merchant/pricing";
import { menuCommand } from "@/modules/merchant/schema";
import { productImage } from "@/modules/catalog/schema";

describe("merchant pricing and validation",()=>{
  it("uses exact millime tier boundaries",()=>{
    expect([3999,4000,10000,10001,15000,15001].map(cost=>sellingPrice(cost,initialPricing)-cost)).toEqual([500,1000,1000,1500,1500,2000]);
  });
  it("rejects provider supplied public prices and markup",()=>{
    expect(menuCommand.safeParse({action:"saveProduct",name:"Test",categoryId:"c123456789012345678901234",description:"",cost:4000,available:true,ingredients:[],harissaDefault:null,supplements:[],sellingPriceMillimes:4000}).success).toBe(false);
  });
  it("accepts only approved catalog paths and internal product photos",()=>{
    expect(productImage.safeParse("/api/catalog/photo/c123456789012345678901234?v=00000000-0000-4000-a000-000000000000").success).toBe(true);
    expect(productImage.safeParse("https://example.com/image").success).toBe(false);
  });
});

describe("AI dish-photo import safety",()=>{
  it("discards model-supplied price and spice intensity for an unpriced dish photo and keeps ingredients as suggestions",()=>{
    const result = extractedMenuSchema.parse({products:[{
      source:"DISH_PHOTO",name:"Pizza photographiée",category:"Pizzas",description:"Pizza garnie",priceMillimes:7000,
      ingredients:["Olives"],suggestedIngredients:["olives","Tomate"],harissaDefault:50,photo:{page:0,x:0,y:0,w:1,h:1}
    }],warnings:[]});
    const product=normalizeExtractedMenu(result,1).products[0];
    expect(product.priceMillimes).toBeNull();
    expect(product.harissaDefault).toBeNull();
    expect(product.ingredients).toEqual([]);
    expect(product.suggestedIngredients.map(i=>i.toLowerCase())).toEqual(["olives","tomate"]);
    expect(product.photo).toMatchObject({page:0,w:1,h:1});
  });
  it("preserves menu prices and explicit ingredients while separating suggestions and invalid crops",()=>{
    const result=extractedMenuSchema.parse({products:[{
      source:"MENU_TEXT",name:"Sandwich",category:"Sandwichs",description:"",priceMillimes:6000,
      ingredients:["Thon"],suggestedIngredients:["thon","Tomate"],harissaDefault:null,photo:{page:2,x:0,y:0,w:1,h:1}
    }],warnings:[]});
    expect(normalizeExtractedMenu(result,1).products[0]).toMatchObject({priceMillimes:6000,ingredients:["Thon"],suggestedIngredients:["Tomate"],photo:null});
  });
});
